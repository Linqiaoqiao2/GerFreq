# GerFreq Backend

Python FastAPI 后端服务

## 安装

```bash
# 使用 pip3
pip3 install -r requirements.txt

# 或使用虚拟环境（推荐）
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## 运行

```bash
python main.py
```

或者使用 uvicorn:

```bash
uvicorn main:app --reload --port 8000
```

## API 文档

启动服务后，访问 http://localhost:8000/docs 查看自动生成的 API 文档。

## 数据目录

- `data/animals.json` - 单词数据
- `data/progress.json` - 用户进度（自动创建）
- `uploads/images/` - 上传的自定义图片

