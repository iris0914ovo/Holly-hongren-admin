# 已合作红人历史来源

- 来源：主项目只读工作簿 `红人历史资料参考/适可_Creator_Screening_V1.xlsx` 的 `03_历史转化事实` 工作表。
- 2026年11月15日核对：46 条有正数历史转化金额、46 个不同主页；其中 45 个 Instagram、1 个 Facebook。源表没有币种或准确店铺字段，网站显示金额原值，店铺标为“待确认”，不推断币种和店铺。
- 只有这份有转化事实的记录和网站中明确“接受合作”的记录进入“已合作红人”。原有 115 条去重历史档案的触达状态未确认，不会据此认定为已合作。
- 网站当前已接受合作但没有销售记录的红人显示“暂无数据”。后续销售额补充需核对来源、币种、店铺归属，再更新同一主页的记录。
- 导入命令：`python scripts/import_historical_collaborations.py --url https://holly-hongren-admin.pages.dev`。令牌从本机 `CF_ACCESS_CLIENT_ID`、`CF_ACCESS_CLIENT_SECRET` 环境变量读取；工作簿内容不进入 Git 仓库。
