import json
import os
import uuid
from datetime import datetime

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
app.json.ensure_ascii = False  # 让 jsonify 返回中文时不转义

# ---------------------------
# 基础配置
# ---------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DATA_FILE = os.path.join(DATA_DIR, "easy_records.jsonl")

# EASY 的固定步骤顺序
STEPS = ["E", "A", "S", "Y"]
NEXT_STEP_MAP = {
    "E": "A",
    "A": "S",
    "S": "Y",
    "Y": "E",
}


# ---------------------------
# 工具函数
# ---------------------------

def ensure_storage():
    """
    确保存储目录和数据文件存在。
    如果没有则自动创建。
    """
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(DATA_FILE):
        with open(DATA_FILE, "a", encoding="utf-8"):
            pass


def read_records():
    """
    从 JSONL 文件中读取全部记录。
    JSONL 格式：每一行都是一条 JSON 记录。
    这样便于追加写入，也方便后期导出分析。
    """
    ensure_storage()
    records = []

    with open(DATA_FILE, "r", encoding="utf-8") as file:
        for line in file:
            line = line.strip()
            if not line:
                continue

            try:
                records.append(json.loads(line))
            except json.JSONDecodeError:
                # 如果某一行损坏，跳过，不影响整体程序运行
                continue

    return records


def append_record(record):
    """
    将一条记录追加写入到 JSONL 文件中。
    """
    ensure_storage()
    with open(DATA_FILE, "a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")


def validate_date(date_str):
    """
    校验日期字符串是否符合 YYYY-MM-DD 格式。
    """
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def parse_datetime(value):
    """
    解析前端传来的时间。
    支持 datetime-local 的格式，例如：
    2026-06-02T09:30

    如果前端不传时间，则默认使用服务器当前时间。
    """
    if not value:
        return datetime.now()

    try:
        return datetime.fromisoformat(value)
    except ValueError:
        raise ValueError("时间格式错误，应为 ISO 或 datetime-local 格式")


def sort_records(records, reverse=False):
    """
    按 created_at 排序。
    因为 created_at 使用 ISO 风格字符串，所以字符串排序即可满足需求。
    """
    return sorted(records, key=lambda item: item.get("created_at", ""), reverse=reverse)


# ---------------------------
# 页面路由
# ---------------------------

@app.route("/")
def index():
    """
    首页：返回前端主页面。
    """
    return render_template("index.html")


# ---------------------------
# API：新增记录
# ---------------------------

@app.route("/api/records", methods=["POST"])
def create_record():
    """
    创建一条 EASY 记录。

    前端示例传参：
    {
        "step": "E",
        "item": "整理当前状态",
        "detail": "把今天要做的事情列出来",
        "happened_at": "2026-06-02T09:30"
    }
    """
    data = request.get_json(silent=True) or {}

    step = (data.get("step") or "").strip().upper()
    preset_choice = (data.get("preset_choice") or "").strip()
    item = (data.get("item") or "").strip()
    detail = (data.get("detail") or "").strip()
    happened_at_raw = (data.get("happened_at") or "").strip()

    # 基本校验
    if step not in STEPS:
        return jsonify({"error": "step 必须是 E / A / S / Y 之一"}), 400

    if not item:
        return jsonify({"error": "细则标题 item 不能为空"}), 400

    try:
        happened_at = parse_datetime(happened_at_raw)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    # 生成一条标准记录
    record = {
        "id": str(uuid.uuid4()),
        "step": step,
        "preset_choice": preset_choice,
        "item": item,
        "detail": detail,
        "created_at": happened_at.isoformat(timespec="seconds"),
        "record_date": happened_at.strftime("%Y-%m-%d"),
    }

    append_record(record)

    return jsonify({
        "message": "记录保存成功",
        "record": record
    })


# ---------------------------
# API：按日期获取记录
# ---------------------------

@app.route("/api/records", methods=["GET"])
def get_records():
    """
    按日期查询记录。
    示例：
    /api/records?date=2026-06-02

    也支持附加 step 过滤：
    /api/records?date=2026-06-02&step=E
    """
    date_str = request.args.get("date", "").strip()
    step = request.args.get("step", "").strip().upper()

    records = read_records()

    if date_str:
        if not validate_date(date_str):
            return jsonify({"error": "date 必须为 YYYY-MM-DD 格式"}), 400
        records = [r for r in records if r.get("record_date") == date_str]

    if step:
        if step not in STEPS:
            return jsonify({"error": "step 必须是 E / A / S / Y 之一"}), 400
        records = [r for r in records if r.get("step") == step]

    # 按时间倒序返回，便于回顾时先看到最新记录
    records = sort_records(records, reverse=True)

    return jsonify({
        "count": len(records),
        "records": records
    })


# ---------------------------
# API：给出“下一步建议”
# ---------------------------

@app.route("/api/next-step", methods=["GET"])
def get_next_step():
    """
    根据某一天的最后一条记录，推断建议的下一步。

    规则：
    - 当天没有记录 -> 建议从 E 开始
    - 当天最后一步是 E -> 建议 A
    - 当天最后一步是 A -> 建议 S
    - 当天最后一步是 S -> 建议 Y
    - 当天最后一步是 Y -> 建议 E
    """
    date_str = request.args.get("date", "").strip()

    # 如果前端没有传日期，则默认按今天计算
    if not date_str:
        date_str = datetime.now().strftime("%Y-%m-%d")

    if not validate_date(date_str):
        return jsonify({"error": "date 必须为 YYYY-MM-DD 格式"}), 400

    records = read_records()
    records = [r for r in records if r.get("record_date") == date_str]
    records = sort_records(records, reverse=False)

    if not records:
        suggested_step = "E"
        reason = f"{date_str} 暂无记录，建议从 E 开始。"
    else:
        last_record = records[-1]
        last_step = last_record.get("step", "E")
        suggested_step = NEXT_STEP_MAP.get(last_step, "E")
        reason = f"{date_str} 最后一条记录是 {last_step}，建议下一步执行 {suggested_step}。"

    return jsonify({
        "date": date_str,
        "suggested_step": suggested_step,
        "reason": reason
    })


# ---------------------------
# 启动入口
# ---------------------------

if __name__ == "__main__":
    ensure_storage()

    # 开发环境运行方式
    # 如果你后续正式部署，建议改为 debug=False，
    # 并使用 gunicorn / uwsgi / nginx 等方式部署。
    app.run(host="0.0.0.0", port=5000, debug=True)
