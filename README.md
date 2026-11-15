# Holly 红人工作流（第一期）

方案与决定见 [docs/PLAN.md](docs/PLAN.md)。本仓库只含代码、配置、迁移和文档；本地 `.wrangler/` 数据库和构建产物不会提交。测试数据必须虚构。

## 本地检查

在 `D:\Desktop\Holly\admin` 运行 `npm ci`、`npm run db:local`、`npm test`、`python -m unittest discover -s tests -p test_adapter.py`、`npm run build`。本地 D1 与生产数据库完全分离。生产库的虚构测试数据已清零；按用户 2026-11-15 授权，真实候选池、最终结果、联系状态与话术已导入。仓库不含这些数据。

## Cloudflare 设置草案（实施前核对）

Pages 使用 Direct Upload；正式及预览 pages.dev 均配置 Access。设置 `CF_ACCESS_TEAM_DOMAIN`（如 `team.cloudflareaccess.com`，无 `https://`）、`CF_ACCESS_AUD`（根应用 AUD）、`CF_ACCESS_UPLOAD_AUD`（上传路径应用 AUD）、`CF_ACCESS_OWNER_EMAIL=iris0914ovo@gmail.com`、`CF_ACCESS_UPLOAD_SERVICE_NAME`（上传 Service Token 的 Client ID）。这些为 Pages 环境变量，不在 Git 中写入值。Access 只允许指定邮箱；Service Auth 仅放行指定 Token。应用在每个 API 请求中验证 Access JWT 签名及声明。静态页面的门禁由 Access 提供；上线前须分别检查正式和预览域名。Service Token 只能调用上传接口，不能操作人工状态或下载。

生产迁移已完成。以后新增迁移命令：`npx wrangler d1 migrations apply holly-hongren-db --remote`，目标数据库 ID `d1420499-f553-46ba-ab91-7e260edfcd5e`。部署命令：`npx wrangler pages deploy dist --project-name holly-hongren-admin --branch main`。私有代码仓库：`https://github.com/iris0914ovo/Holly-hongren-admin.git`。用户已授权后续部署直接执行。

## 手动上传与下载

上传前在本机环境变量中设置 `CF_ACCESS_CLIENT_ID` 和 `CF_ACCESS_CLIENT_SECRET`；命令从环境读取，不打印、不写入文件。下载与清理使用 `cloudflared access login` 获得的当前用户身份，须在本机安装 `cloudflared`。正式站点地址应使用实际 Pages 项目域名。上传示例：

`python scripts/cloud_cli.py upload --url https://holly-hongren-admin.pages.dev --date 2026-11-15`

上传读取主项目 `outputs/<店铺>/<YYYYMMDD>/` 中三个店铺的最终 Excel，仅读取「符合要求」「待审核」行；Wig 参考组不导入。同日每个 run_id 独立。当前每批最多 15 行，超出时安全停止，不静默漏行。

状态下载示例：

`python scripts/cloud_cli.py download --url https://holly-hongren-admin.pages.dev`

下载会写入主项目 `stores/<店铺>/cloud_status.csv`，列为「店铺、标准化主页链接、状态、更新日期」。手动运行后，本地筛选流程按已确认的两条规则读取该文件去重。

云端虚构数据测试及清理命令、Access 配置和上线验收见 [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md)。

组长运行、D1 直传与周五集中审核见 [docs/TEAM_WORKFLOW.md](docs/TEAM_WORKFLOW.md)。

## 推送前

从本目录检查 `git status --short` 和 `git diff --cached --name-only`，只允许代码、配置、迁移、文档；扫描提交及历史中的凭证、邮箱和真实账号，不提交 `.wrangler/`、Excel、CSV、日志、导出或备份。`.gitignore` 不会移除已经跟踪的文件。
