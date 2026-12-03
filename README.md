# 影子中文 Shadow Chinese

帮助海外华人儿童（8–12 岁，能听会说、不认字）学习认读、朗读、阅读的手机 app 与课程体系。
目标：学完全部课程，达到中国小学三年级阅读水平（统编版 1–3 年级累计约 1900 字）。

## 目录

| 路径 | 内容 |
|---|---|
| `docs/` | L1 网页演示版（GitHub Pages 发布这个文件夹） |
| `docs/data/course.json` | 由脚本生成的课程数据，不要手改 |
| `docs/vendor/sherpaw/` | 开源语音识别运行库（sherpa-onnx 的 WebAssembly 版，Apache-2.0） |
| `docs/model/` | 中文语音识别模型 `model.int8.onnx` + `tokens.txt`（sherpa-onnx streaming zipformer small CTC zh int8） |
| `course/L1_chars.csv` | L1 的 300 字，分 10 单元 |
| `course/L1_lessons.json` | L1 课文源文件（人工审校后在这里改） |
| `course/DESIGN.md` | 课程与产品设计决定 |
| `scripts/` | 字表生成、课程数据生成、评分测试 |

## 管理后台：更换示范声音

1. 打开 `https://dogdad317.github.io/shadowchinese/admin/`，试听 187 个开源声音，选定编号。
2. 打开 GitHub → Actions → **Generate voice clips** → Run workflow → 输入编号。
3. 约 10 分钟后 357 段音频全部重新生成并自动发布（`.github/workflows/voice.yml` → `scripts/make_tts.py`）。

管理页本身只用于试听，不需要密码；真正改动 app 的那一步必须登录仓库所有者的 GitHub 账号才能执行。

## 修改课文后

```bash
python3 scripts/build_course.py --dict <chinese-dictionary>/character/common/char_common_base.json
node scripts/score_test.mjs
```

`build_course.py` 会检查：每课用字都已在本单元或之前学过、拼音数量与汉字数量一致。

## 本地预览

```bash
cd docs && python3 -m http.server 8000
```

麦克风只在 `https://` 或 `localhost` 下可用。
