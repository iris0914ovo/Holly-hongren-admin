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
- [ ] 站长编辑身份的线上状态流转验收仍未完成；本地虚构数据流转测试已通过。
- [x] 站长已重新登录；重新上传三店各 2 条虚构结果并在站长页面看到 Rolecosplay 的两个标签和待审核操作。浏览器控制随后因无法可靠确认网址被停止，未提交编辑动作。再次仅按 `is_test=1` 清理，远程 creators、store_creators、imports、screening_results、workflow_events、users 总数均为 0；stores 保留 3。
- [x] `docs/TEAM_WORKFLOW.md` 已改为 Holly，写明站长负责准备、Holly 本机运行与上传、D1 中查看及周五审核；Holly 专用令牌和权限尚未开通。
- [x] 用户授权真实数据导入：2026-11-11 三店现行最终表 24 行、2026-11-10 旧版最终表中可核对的待审核 3 行已入 D1；旧版排除与 Wig 参考组未导入。候选池跳过已排除项后导入 110 行；联系表 12 行中 Feycici 已触达 5 行记入事件，另 7 行保留为未触达。远程核对 creators 114、store_creators 115、imports 5、screening_results 27、contact events 5。
- [x] 总览首页与分店指标已实现并部署；候选总数按跨店去重账号计，符合要求按原筛选结果计，触达按实际状态计。
- [x] 用户确认后应用生产迁移 `0004_templates.sql`，部署话术页，并将联系表中的 16 段话术导入 D1；文案正文未进入 Git。远程复核 creators 114、store_creators 115、imports 5、screening_results 27、contact events 5、outreach_templates 16，测试红人 0。
- [x] 用户确认后应用 `0005_legacy_history.sql`，只读历史档案页已部署。Rolecosplay 73 条、L-email Wig 42 条旧去重记录入独立表，原始触达状态不明，不进入候选池或待触达。远程核对 legacy_history 115、creators 114、store_creators 115、outreach_templates 16、触达事件 5；测试历史行 0。
# 2026年11月15日：界面与历史合作补充

- 生产迁移 `0006_historical_collaborations.sql` 已经用户逐项确认并应用到 `holly-hongren-db`，核对迁移记录为 1 条，迁移后新表初始为空。
- 从 `03_历史转化事实` 导入 46 条真实历史合作记录；远程核对 46 个不同主页、46 条金额、0 条测试数据。源表未标币种和准确店铺，页面按“待确认”呈现。
- 每日结果新增带运行点的月份日历；总览候选池数字按实际 `pool` 状态计算并防止并发请求重复渲染；新增已合作红人页、登录邮箱显示、日期中文化、状态中文化；界面改为黑白极简样式。
- 本地 `npm test` 5 项通过，`npm run build` 通过，Pages Direct Upload 已部署。由于当前命令行的个人 Access 会话未返回 JSON，线上登录态的视觉验收仍需从已登录浏览器完成。

# 2026年11月15日：工作台视觉优化与 Holly 上传准备

- 工作台改为黑白灰数据界面：分组导航、深色主数字区、指标区、店铺进度条、表格悬停和日历动效；加入数字过渡和减少动效偏好支持，窄屏切换为横向导航。
- Holly 专用上传令牌的身份与店铺范围校验已写入代码，命令支持 `--store` 仅上传指定店铺。尚未创建她的令牌或配置生产环境变量；后续筛选结果需运行上传命令才进入 D1，不会自动同步。候选池原始 CSV 不在最终 Excel 上传范围内。
- 本地以完全虚构数据运行 JavaScript 6 项、Python 2 项测试并通过；使用本地虚构数据预览了改版工作台。

# 2026年11月15日：Holly 数据权限决定

- 用户指定 Holly 使用 `591404952@qq.com`，可查看并编辑三个店铺的全部红人工作流数据；网站代码、部署和 Cloudflare/GitHub 管理权限仍由站长保留。
- 已在生产 D1 `users` 中建立 `role=editor, active=1, is_test=0` 的账号，远程查询已核对。正式网站的 Cloudflare Access 邮箱允许策略已加入该邮箱，保存成功后重新打开策略，核对站长、只读账号和 Holly 三个邮箱均仍在允许名单。Holly 专用上传令牌与电脑配置尚未完成；她的实际登录和编辑操作仍需线上验收。

# 2026年11月15日：导航文字可读性

- 提高「工作台／流程／资料」分组标题、导航序号和「红人运行工作流」文字的字号、字重与深色背景对比度；允许中文字体合成粗体。
- 本地 JavaScript 6 项测试、构建和差异检查通过；Pages Direct Upload 已部署样式更新。

# 2026年11月16日：运行完成后上传

- 主项目 `AGENTS.md` 增加最终 Excel 生成后由运行对话自动执行上传命令的规则，成功状态须核对；中断批次不上传。Holly 电脑仍须先配置独立服务令牌。
- 上传命令在指定店铺与日期没有最终 Excel 时明确失败；Python 命令测试 2 项通过。
