# 项目交接：红人筛选与工作台

## 目录和边界

主项目根目录包含 `AGENTS.md`、`docs/`、`shared/`、`stores/` 和 `outputs/`。先读根目录 `AGENTS.md`、`docs/data_contract.md`、`docs/sources.md`；筛选、去重和浏览限制按其最新规则执行。`admin/` 是独立的工作台 Git 仓库。主项目资料可能包含真实红人数据，不得推送到 GitHub。

工作台使用 Cloudflare Pages、Functions、D1 和 Access，地址 https://holly-hongren-admin.pages.dev 。生产 D1 名称 `holly-hongren-db`，ID 见 `admin/wrangler.jsonc`。数据库保存在 Cloudflare，压缩包不是数据库备份；收件地址仅编辑权限可见，不得写入代码、导出或日志。隐私保留规则见 `privacy-retention.md`。

## 查看数据库

在有 Cloudflare 授权的电脑上，从 `admin/` 打开 PowerShell，先运行 `npm ci`，然后执行只读示例：

```powershell
npx wrangler d1 execute holly-hongren-db --remote --command "SELECT name FROM d1_migrations ORDER BY id;"
npx wrangler d1 execute holly-hongren-db --remote --command "SELECT store_slug,status,count(*) AS n FROM store_creators GROUP BY store_slug,status;"
```

Cloudflare 账号须有数据库访问权限；需要登录时由用户在本机按提示操作。真实账号和地址按任务最小范围查看，不要贴到日志或 GitHub。正式库迁移仍需先向用户列出命令、目标并取得确认；不要把查询命令改成删除或更新。

## 上传与工作流

从主项目根目录参考根目录 `AGENTS.md` 的“最终结果自动同步到网站”；Holly 电脑的安装和权限状态以 `TEAM_WORKFLOW.md` 为准。服务令牌只能放本机环境变量 `CF_ACCESS_CLIENT_ID`、`CF_ACCESS_CLIENT_SECRET`；压缩包不包含令牌，也不包含 Cloudflare 登录会话。上传最终 Excel 后核对返回结果；GitHub 不存红人数据。

## GitHub 和部署

私有仓库 https://github.com/iris0914ovo/Holly-hongren-admin.git 只存 `admin/` 代码。压缩包不包含 `.git` 和登录凭据；新电脑需由用户授权 GitHub 后，先在单独目录克隆该仓库，再将需要的代码改动合并到克隆目录，不能把整个主项目放进仓库。执行 `git status`、检查暂存文件没有数据或密钥，再提交并运行 `git push origin main`。如本机网络要求代理，可按用户实际代理设置临时指定，勿硬编码。

网站部署：在 `admin/` 运行 `npm ci`、`npm test`、`npm run build`，再按用户当前授权执行 `npx wrangler pages deploy dist --project-name holly-hongren-admin --branch main`。地址到期清理 Worker 的配置见 `wrangler.retention.jsonc`，不要未经检查覆盖其调度。生产数据库迁移另须确认。
