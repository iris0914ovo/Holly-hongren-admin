# Holly 运行与周五集中审核

## 结果去向

Holly 在她电脑运行主项目筛选。主项目暂时仍在她电脑生成过程文件和最终 Excel；上传命令读取最终 Excel、检查敏感内容，再把「符合要求」「待审核」及原因代码写入 Cloudflare D1 `holly-hongren-db`。站长在网站直接看 D1 数据，无需接收 Holly 的表格。Wig 参考组、排除行和收件信息不上传。GitHub 私有仓库只放代码、配置和迁移，绝不放红人数据。

Cloudflare Pages 不运行 Instagram 登录、抓取或筛选。Holly 仍按主项目规则逐号核实；验证码、登录挑战、限流照规则停止。同一 run_id 重传幂等，同一天不同 run_id 在网站分别显示。

## 站长先完成

1. 完成站长编辑身份线上验收并确认虚构测试数据清零。取得 Holly 的 Access 登录邮箱和负责店铺。当前个人角色只有 viewer/editor，尚无店铺级隔离，不应直接授予她 editor。
2. 为 Holly 创建独立的 Access Service Token，只在正式站点 `/api/import` 应用授予 Service Auth，不共享站长令牌。在 Pages 生产环境变量设置 `CF_ACCESS_HOLLY_SERVICE_NAME` 为该令牌的 Client ID，`CF_ACCESS_HOLLY_STORES` 为允许的店铺 slug（英文逗号分隔，例如 `rolecosplay,lemail_wig`）。代码会拒绝 Holly 令牌对其他店铺及旧档、话术、合作历史等导入类型的请求；两个值未配置时，该令牌不能上传。令牌 Secret 只保存在 Holly 电脑的本机环境变量中。
3. 若 Holly 自己下载云端去重状态，把她邮箱加入正式站点 Access 策略，在 D1 `users` 授予 viewer。viewer 可看全部店铺并下载，不能审核或触达。若只允许她看指定店铺，须先实现店铺级权限。站长也可亲自下载 `cloud_status.csv` 后交给 Holly，文件包含主页和状态，不能放 GitHub。
4. 在 Holly 电脑准备 Python、项目代码和店铺目录。建议保持 `<工作目录>/admin`、`<工作目录>/stores/<店铺>`、`<工作目录>/outputs/<店铺>`。站长可远程协助一次安装和虚构数据演练。专用令牌只放 Holly 电脑的用户环境变量 `CF_ACCESS_CLIENT_ID`、`CF_ACCESS_CLIENT_SECRET`，不写脚本、配置、日志或仓库。

远程协助时由站长完成安装、代码更新、Access 策略和独立令牌配置，并在 Holly 电脑用虚构批次试传一次。然后在她电脑保存下面的两条固定命令，Holly 日常只需按主项目规则运行筛选、执行下载与上传、核对终端行数；失败时停止并联系站长。Holly 不需要进入 Cloudflare Dashboard，也不需要接触生产数据库管理界面。

## Holly 每次运行

1. 筛选前更新 `stores/<店铺>/cloud_status.csv`；缺失时按主项目 `AGENTS.md` 停止核实或补池并提示站长。
2. 按主项目规则筛选，确认 `outputs/<店铺>/<YYYYMMDD>/` 有带日期和 run_id 的最终 Excel，并保留过程记录。
3. 执行上传。成功逐店显示 run_id、`imported` 和行数；同批重传显示 `already_imported`。失败时保留文件和 run_id，只把不含令牌及红人资料的错误描述交给站长。成功后无需把 Excel 发给站长。

在 Holly 电脑的 PowerShell 运行：

```powershell
cd <工作目录>\admin
python scripts/cloud_cli.py download --url https://holly-hongren-admin.pages.dev --root <工作目录>
python scripts/cloud_cli.py upload --url https://holly-hongren-admin.pages.dev --root <工作目录> --store <店铺slug> --date YYYY-MM-DD
```

下载使用 Holly 自己的 Access 用户登录；上传从本机环境变量读取专用令牌。**Holly 专用令牌和 Pages 环境变量完成前，上传仍只由站长在自己电脑执行。** 上传是每次运行后的手动步骤，并非筛选结束即自动上传。当前上传器需要她电脑的最终 Excel 作为输入；“不传到站长本地”已可行。“完全不生成本地 Excel”或筛选结束自动触发上传，需修改主项目输出流程，当前尚未实施。

## 站长在网站查看与周五处理

打开 `https://holly-hongren-admin.pages.dev/`，用站长邮箱登录。在「每日结果」选择店铺、日期、run_id；「符合要求」「待审核」显示 Holly 上传的行。周五逐店逐批审核，确认安全红线账号不能放行；其余放行必须填写人工核实说明。审核通过与直接符合要求者进入「待触达」。站长人工联系并登记日期、渠道、操作人；未处理者留在原状态。回复后按真实结果标记接受或拒绝，拒绝必填原因。系统不自动发送私信、邮件，也不设置自动抓取或定时触达。

## 现状

第一期已支持三店批次导入、审核、候选池、触达和拒绝；总览按去重候选、原始符合要求结论和实际已触达状态分别统计。站长还可在「话术」页查看原工作簿的 16 段文案；「历史档案」只读展示两店 115 条旧去重记录，原始触达状态不明，不参与可联系队列。Holly 专用上传身份的代码和店铺范围校验已实现，但她的邮箱、实际店铺范围、独立令牌与线上权限验收尚未配置。网页运行筛选和完全取消本地 Excel 尚未实现；当前个人浏览权限也没有店铺级隔离。站长编辑身份的线上状态流转尚未完整验收，完成前不交付 Holly 的真实数据上传权限。
