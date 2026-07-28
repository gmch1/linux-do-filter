# Linux.do 文章屏蔽器

一个用于 [Linux.do](https://linux.do/) 的用户脚本，自动隐藏主题列表中的广告推广、福利羊毛、抽奖和账号交易等内容。

脚本安装后会在后台自动运行，无需手动操作。

## 功能

- 按主题、分类和标签过滤已知推广内容
- 根据标题短语和组合语义识别促销、赠送、邀请码、成品号、代充等内容
- 同时过滤首屏主题和滚动、翻页后加载的主题
- 使用页面节点检查兜底，减少缓存或脚本注入时机造成的漏网内容
- 仅在 `linux.do` 运行，不申请额外浏览器权限，也不会向第三方发送数据

## 下载与安装

1. 先安装用户脚本管理器，例如 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)。
2. 前往 [Greasy Fork 脚本页面](https://greasyfork.org/zh-TW/scripts/587100-linux-do-%E6%96%87%E7%AB%A0%E5%B1%8F%E8%94%BD%E5%99%A8)，点击“安裝此腳本”。
3. 打开或刷新 [Linux.do](https://linux.do/)，脚本会自动生效。

通过 Greasy Fork 安装后，用户脚本管理器会自动检查并安装后续更新。

## 当前过滤范围

脚本优先使用 Linux.do（Discourse）提供的结构化信息，当前包括：

- “福利羊毛”及相关子分类
- `高级推广`、`公益推广`、`中转站`、`福利羊毛`、`抽奖`、`薅羊毛` 等标签
- 明确表达促销或赠送意图的标题，例如优惠码、邀请码、免费领取、成品号、代充、抽奖、白嫖和特惠等
- 同时出现利益诱因、推广商品、行动号召或商业动作等多组信号的标题
- 少量固定屏蔽的主题

为减少误伤，脚本不会因为标题中单独出现“免费”“注册”“机场”或 `key` 等宽泛词就直接过滤。

## 注意事项

- 当前规则写在脚本中，暂时没有设置界面或自定义名单。
- 标题语义判断无法保证完全准确，可能出现漏判或误判。
- 如果 Linux.do 调整页面结构或接口，部分过滤方式可能暂时失效。

遇到问题或希望调整规则，可以在 [Issues](https://github.com/gmch1/linux-do-filter/issues) 中反馈，并附上主题链接和期望结果。

## 工作原理

脚本在页面启动时过滤 Discourse 的首屏预加载数据，并拦截后续同源 JSON 请求中的主题列表；如果内容已经渲染，还会检查页面中的主题节点并隐藏匹配项。

具体规则和实现见 [`linux-do-list-filter.user.js`](https://github.com/gmch1/linux-do-filter/blob/main/linux-do-list-filter.user.js)。

## 许可证

[MIT](LICENSE)
