# 第一期进度

- [x] 方案和已批准决定写入 `docs/PLAN.md`；完成文件可读性检查。
- [x] 项目骨架、迁移、身份与权限入口；本地 D1 迁移执行成功。
- [x] Excel 适配、上传与去重代码；虚构工作簿适配测试通过。
- [x] 每日结果及工作流页面代码；虚构数据库接口流转测试通过，浏览器验收待 Access 测试环境。
- [x] 本地状态下载命令代码；虚构数据接口测试通过，在线四身份测试待 Access 正式配置。
- [x] 主项目两处已确认规则增补；仅改 `AGENTS.md` 顶部和 `docs/candidate_discovery.md` 去重步骤。
- [x] 生产库虚构测试标记、清理预览与确认命令；本地 D1 迁移及清理测试通过。
- [x] 上线命令、Access 路径、四身份验收及清理步骤写入 `docs/LAUNCH_CHECKLIST.md`。
- [x] Wrangler 本地编译成功；本地首页返回 200、无 Access JWT 的 API 返回 401。4 项 Node 测试、1 项工作簿适配测试和构建通过。
- [x] 生产迁移由用户本机完成；首次 Pages Direct Upload 已部署；33 个项目文件已推送至私有仓库，提交 `0c614a4`。
- [x] 用户确认正式与预览域名及上传路径均配置 Access，匿名六地址已验证。
- [x] 正式 Pages 环境补齐 `CF_ACCESS_TEAM_DOMAIN`、`CF_ACCESS_AUD`、`CF_ACCESS_OWNER_EMAIL` 并重新部署；上传路径的 Access 验证正常。
- [x] 三店各上传 2 条带 `is_test=1` 的虚构结果；再次上传均返回 `already_imported`。远程计数：creators 6、store_creators 6、imports 3、screening_results 6、workflow_events 0、测试 users 1。
- [x] 匿名正式和部署地址的首页、CSS、API 均被拦截；服务令牌可上传、不能访问浏览或清理接口；第二邮箱只读可看结果，写入及清理返回 403。
- [x] 增加右上角 Access「退出」入口，修复切换店铺时沿用旧批次；新增跨店批次隔离验证。Node 4 项、Python 2 项测试及构建通过。
- [x] 远程虚构测试行按 `is_test=1` 清理：删除前 creators 6、store_creators 6、imports 3、screening_results 6、workflow_events 0、users 1；删除后六张业务表总行数均为 0，stores 3 保留。因命令行仍缓存只读身份，实际使用 Wrangler 对生产 D1 执行限定条件删除，未经过 `purge-test` HTTP 命令。
- [x] 组长运行与周五集中审核方案写入 `docs/TEAM_WORKFLOW.md`；尚未开通组长身份或令牌。
- [ ] 站长编辑身份的线上状态流转验收仍未完成；本地虚构数据流转测试已通过。站长浏览器会话在检查退出入口时误退出，需重新登录后测试。
