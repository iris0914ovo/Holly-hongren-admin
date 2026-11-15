# 第一期上线检查（2026-11-15）

所有命令从 `D:\Desktop\Holly\admin` 执行。生产迁移、首次部署、推送三项，分别在用户确认具体命令与目标后执行。本清单是准备材料，不代表已执行。生产 D1 名称 `holly-hongren-db`，ID `d1420499-f553-46ba-ab91-7e260edfcd5e`。测试数据全部虚构，`is_test=1` 且批次以 `TEST-` 开头；真实上传必须 `is_test=0`。

## A. 推送前检查及推送

命令：`git status --short`。目标：`admin/.git`。预期：只出现 `.gitignore`、`PROGRESS.md`、`README.md`、`package.json`、`package-lock.json`、`wrangler.jsonc` 以及 `config/`、`docs/`、`functions/`、`migrations/`、`scripts/`、`src/`、`tests/`、`web/`。绝不出现 `outputs/`、`stores/`、`.wrangler/`、`dist/`、Excel、CSV、数据库、日志、`.env`、`.dev.vars`。

命令：`git add .`，然后 `git diff --cached --name-only` 和 `git diff --cached --check`。目标：仅本独立仓库。预期：列表符合上述范围，`--check` 无输出。人工检查 `git diff --cached`，扫描 `git grep -n -I -i -E 'client.secret|api.key|bearer |password|private.key|@gmail.com|@outlook.com' -- ':!docs/LAUNCH_CHECKLIST.md'`；其中允许的单个登录邮箱须人工确认仅用作配置说明，不能有凭证、真实红人账号、地址或电话。再检查 `git ls-files`，确保没有受忽略文件被跟踪。若发现秘密已进入提交历史，停止推送并轮换。

待确认后命令：`git branch -M main`，`git remote add origin https://github.com/iris0914ovo/Holly-hongren-admin.git`（如已设置则核对 `git remote -v`），`git commit -m "Implement phase one creator workflow"`，`git push -u origin main`。目标：该私有仓库，不是主项目。预期：GitHub main 出现同一提交，只含上述文件。当前未执行。

## B. 生产迁移

先核对：`npx wrangler whoami` 和 `npx wrangler d1 list`。目标：正确 Cloudflare 账户及上述数据库 ID。预期：账户可见且数据库 ID 完全一致。待确认后执行：`npx wrangler d1 migrations apply holly-hongren-db --remote`。目标：**生产** `holly-hongren-db`。预期：`0001_core.sql`、`0002_test_marker.sql`、`0003_test_events.sql` 均显示成功；再次执行显示无待应用迁移。当前未执行。

## C. Pages 首次部署（Direct Upload）

待确认后先执行 `npx wrangler pages project create holly-hongren-admin --production-branch main`。目标：Cloudflare Pages Direct Upload 项目 `holly-hongren-admin`、生产分支 `main`；不授权 GitHub 连接。预期：项目列表出现 Direct Upload 项目，分配正式 pages.dev 地址（若名称已占用，以实际域名为准）。**先完成下节正式和预览 Access 保护及匿名验证，再执行** `npm ci`、`npm run build`、`npx wrangler pages deploy dist --project-name holly-hongren-admin --branch main`。目标：该受保护的正式项目。预期：部署输出正式 URL，登录后 Functions 可响应 `/api/*`。若空项目尚不能配置或验证 Access，就先停在项目创建后，不上传站点内容。来源：https://developers.cloudflare.com/pages/get-started/direct-upload/

## D. Access：正式与预览域名

Cloudflare Dashboard → Workers & Pages → `holly-hongren-admin` → Settings → General → Enable access policy。此操作最初只保护预览。点 Manage 进入 Zero Trust → Access controls → Applications → 项目应用 → Configure → Public hostname，将 Subdomain 的 `*` 删除并保存，保护正式 `holly-hongren-admin.pages.dev`。回 Pages → Settings → General 再次选择 Enable access policy，确认 Zero Trust 中出现正式域名和 `*.holly-hongren-admin.pages.dev` 两个应用。两者仅允许 `iris0914ovo@gmail.com`；测试只读邮箱须先明确加入 Access 允许名单，再在 D1 `users` 中设为 viewer。来源：https://developers.cloudflare.com/pages/platform/known-issues/#enable-access-on-your-pagesdev-domain

在 Zero Trust → Access controls → Applications 中，对正式域名另建更具体的 Self-hosted 应用路径 `/api/import`，仅设置 Service Auth 策略并指定单个上传 Service Token；不要给它个人邮箱 Allow。更具体路径优先于根应用，来源：https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/ 。此令牌在应用代码中也只能进入导入接口。下载和 purge 使用已登录用户身份。预览域名不接受此服务令牌，除非未来明确配置和验证。

Pages → Settings → Variables and Secrets 中设置 `CF_ACCESS_TEAM_DOMAIN`、`CF_ACCESS_AUD`（根应用 AUD）、`CF_ACCESS_UPLOAD_AUD`（`/api/import` 应用 AUD）、`CF_ACCESS_OWNER_EMAIL=iris0914ovo@gmail.com`、`CF_ACCESS_UPLOAD_SERVICE_NAME`（Service Token Client ID）。这些值不写入仓库；配置变化后重新部署。应用按路径分别验证两个 AUD。

匿名验证：在未登录的隐私浏览器分别打开正式首页、正式 `/api/stores`、预览首页和预览 `/api/stores`；应进入 Access 登录或收到 401/403，不得看到应用内容或 JSON。用 `curl.exe -I` 验证所有可达域名；不得返回可读页面。正式域名与随机预览 URL 都要检查。

## E. 服务令牌与上传

Zero Trust → Access controls → Service credentials → Service Tokens → Create Service Token，记录 Client ID 和 Secret 到本机密码管理器。再到上述 `/api/import` 应用的 Policies 新增 Service Auth，仅 Include 此 Token。其他应用和路径不添加该令牌。来源：https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/

本机 PowerShell 会话设置 `$env:CF_ACCESS_CLIENT_ID = '<Client ID>'` 与 `$env:CF_ACCESS_CLIENT_SECRET = '<Client Secret>'`；不要把赋值语句存入仓库或日志。测试命令：`python scripts/cloud_cli.py upload-test --url https://holly-hongren-admin.pages.dev --date 2026-11-15`。目标：生产 D1 中仅带 `is_test=1` 的虚构行。预期：每店显示 `imported 2`；重复运行显示 `already_imported 2`。正式名单上传命令：`python scripts/cloud_cli.py upload --url https://holly-hongren-admin.pages.dev --date YYYY-MM-DD`，只在清理测试行且获准使用真实资料后执行。

## F. 四身份验收

匿名：隐私浏览器访问首页与 `/api/stores`，均被 Access 拦截；直接 POST `/api/action`、`/api/import` 也被拦截。

只读：第二邮箱在 Access 中设允许，D1 `users` 中的 `email`、`role=viewer`、`active=1` 正确配置；`subject` 可与此邮箱相同作为本地稳定键。经用户单独确认生产写入后，可执行 `npx wrangler d1 execute holly-hongren-db --remote --command "INSERT INTO users(subject,email,role,active,is_test) VALUES('<SECOND_EMAIL>','<SECOND_EMAIL>','viewer',1,1)"` 创建虚构测试身份记录；若是真实第二邮箱，应设 `is_test=0` 且此行不会被 purge-test 清理。登录后可查看每日结果和队列；POST `/api/action` 返回 403，`/api/purge-test` 返回 403；不能访问上传路径。不要用网页是否显示按钮代替 API 验证。

编辑：`iris0914ovo@gmail.com` 登录，查看结果、人工通过（空说明返回 400）、退回候选池、重新放行、触达、拒绝（空原因返回 400）并核对事件记录。确认安全红线返回 403；跨店已触达先返回 409 提示，确认后才继续。`/api/purge-test` 仅此身份可访问。

服务令牌：上述 `upload-test` 成功；相同令牌请求 `/api/stores`、`/api/action`、`/api/cloud-status`、`/api/purge-test` 应被 Access 或应用返回 401/403。令牌失效或错误时上传失败。若任何一项与预期不符，停止真实导入。

## G. 测试清理与真实导入

用户登录命令：`cloudflared access login https://holly-hongren-admin.pages.dev`，然后 `python scripts/cloud_cli.py purge-test --url https://holly-hongren-admin.pages.dev`。目标：仅 D1 中 `is_test=1` 的用户、创作者、店铺关系、批次、结果和事件。预期：先显示各表待删除数量，输入 `PURGE_TEST` 后显示各表剩余测试行均为 0。再运行同一命令应显示全 0 且不执行删除。此命令不删 `is_test=0` 的行；D1 Time Travel 免费版 7 天内仍可能恢复删除前数据。

最后核对匿名及四身份结果、生产环境 Access 配置、D1 测试行全 0，再运行真实上传。上传后按用户身份执行 `python scripts/cloud_cli.py download --url https://holly-hongren-admin.pages.dev`；预期每店写 `stores/<店铺>/cloud_status.csv`，本地筛选按已确认规则读取去重。来源：https://developers.cloudflare.com/cloudflare-one/tutorials/cli/
