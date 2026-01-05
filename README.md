# GerFreq - German Learning Web Application

这是一个德语学习Web应用，帮助用户学习德语名词的冠词（der, die, das）。

## 项目结构

```
GerFreq/
├── frontend/          # React + TypeScript 前端
├── backend/           # Python FastAPI 后端
└── README.md         # 项目说明
```

## 技术栈

### 前端
- React 18
- TypeScript
- Vite
- React Router
- Axios
- React Icons

### 后端
- Python 3.8+
- FastAPI
- Uvicorn

## 清理旧文件（首次使用）

如果项目中有旧的 React Native 文件，请先清理：

```bash
# 运行清理脚本
./cleanup.sh

# 或手动删除以下目录（如果存在）：
# components, screens, navigation, TabNavigator, styles, utils, data, AppStore, assets, node_modules
```

## 快速开始

### 安装依赖

**前端：**
```bash
cd frontend
npm install
```

**后端：**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 运行应用

**方式1：使用启动脚本（推荐）**

```bash
# macOS/Linux
./start.sh

# Windows
start.bat
```

**方式2：分别启动**

```bash
# 终端1: 启动后端
cd backend
source venv/bin/activate  # Windows: venv\Scripts\activate
python main.py

# 终端2: 启动前端
cd frontend
npm run dev
```

### 访问应用

- **前端**: http://localhost:3000
- **后端 API**: http://localhost:8000
- **API 文档**: http://localhost:8000/docs

## API 端点

### Words
- `GET /api/words` - 获取所有单词
- `GET /api/words/{word}` - 获取特定单词
- `POST /api/words` - 创建新单词
- `PUT /api/words/{word}` - 更新单词
- `DELETE /api/words/{word}` - 删除单词

### Progress
- `GET /api/progress` - 获取用户进度
- `POST /api/progress` - 更新用户进度

### Images
- `POST /api/images/{word}` - 上传自定义图片
- `GET /api/images/{filename}` - 获取图片
- `DELETE /api/images/{word}` - 删除自定义图片

## 功能特性

- ✅ 学习德语名词的冠词（der/die/das）
- ✅ 进度跟踪
- ✅ 发音功能（使用浏览器TTS）
- ✅ 自定义图片上传
- ✅ 响应式设计
- ✅ 暗色主题

## 开发说明

### 环境变量

前端可以通过 `.env` 文件配置：

```
VITE_API_BASE_URL=http://localhost:8000/api
```

### 数据格式

单词数据存储在 `backend/data/animals.json` 中，格式如下：

```json
{
  "Word": {
    "Pronunciation": "pronunciation",
    "Plural": "plural",
    "Article": "der|die|das",
    "Category": "category",
    "Image": "image.jpg",
    "Sound": "sound.mp3",
    "Sentence_DE": "German sentence",
    "Sentence_EN": "English sentence"
  }
}
```

## 项目结构说明

- `frontend/` - React Web 前端应用
- `backend/` - Python FastAPI 后端服务
- `frontend/public/assets/images/` - 静态图片资源
- `backend/data/` - 数据文件
- `backend/uploads/images/` - 用户上传的图片

## 许可证

MIT
