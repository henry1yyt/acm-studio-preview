export const ojPlatforms = [
  {
    id: "codeforces",
    name: "Codeforces",
    home: "https://codeforces.com/",
    example: "your_handle",
    url: "https://codeforces.com/profile/your_handle",
    field: "Last name (English)（英文姓氏）",
    settings: "https://codeforces.com/settings/social",
    screenshot: "",
    scope:
      "官方 API：真实提交 ID、判定和提交时间。历史分页尚未完成时只展示已导入部分。",
    note: "将 Last name (English) 的整项内容替换为完整验证码，不保留原姓氏、不追加空格或其他内容。验证成功后可恢复原值。",
  },
  {
    id: "atcoder",
    name: "AtCoder",
    home: "https://atcoder.jp/",
    example: "your_handle",
    url: "https://atcoder.jp/users/your_handle",
    field: "Affiliation（所属）",
    settings: "https://atcoder.jp/settings?lang=en",
    screenshot: "",
    scope:
      "AtCoder Problems 第三方公开 API，可能延迟或缺失；保存真实提交 ID、判定与时间，不是 AtCoder 官方接口。",
    note: "在资料设置的 Affiliation 中追加完整验证码，并确认英文公开主页能够看到。",
  },
  {
    id: "luogu",
    name: "洛谷",
    home: "https://www.luogu.com.cn/",
    example: "123456",
    url: "https://www.luogu.com.cn/user/123456",
    field: "个性签名（slogan）",
    settings: "",
    screenshot: "",
    scope:
      "主站公开练习 JSON：真实已通过题目快照，没有提交 ID、提交次数或提交时间；不计入按时间统计的新增 AC 和排行榜。",
    note: "登录本人洛谷账号，打开本人主页并点击签名，在原签名后用空格分隔追加完整验证码。不是个人介绍或讨论；公开练习需允许访问。",
  },
  {
    id: "nowcoder",
    name: "牛客",
    home: "https://ac.nowcoder.com/",
    example: "123456789",
    url: "https://ac.nowcoder.com/acm/contest/profile/123456789",
    field: "个人简介",
    settings: "",
    screenshot: "",
    scope:
      "竞赛站“TA的练习”公开提交：真实运行 ID、判定和北京时间；不含社区面试题或独立比赛记录。非正式开放 API。",
    note: "登录本人牛客账号，打开竞赛主页并点击右上角“编辑”，在个人简介原内容后用空格分隔追加完整验证码并确认。使用竞赛主页网址中的数字 UID，不是昵称。",
  },
  {
    id: "qoj",
    name: "QOJ",
    home: "https://qoj.ac/",
    example: "your_handle",
    url: "https://qoj.ac/user/profile/your_handle",
    field: "暂不可用",
    settings: "",
    screenshot: "",
    scope:
      "当前匿名提交列表和资料页均跳转登录。尚未接通真实同步，也没有可用的匿名控制权验证。",
    note: "可保存标识备忘，但不能验证或同步。请使用清楚标注的手工记录；不要提交密码或 Cookie。",
  },
];

export function ojName(platform: string) {
  return (
    ojPlatforms.find((item) => item.id === platform)?.name ||
    (platform === "manual" ? "手工" : platform)
  );
}

export function ojProfileUrl(platform: string, handle: unknown) {
  const guide = ojPlatforms.find((item) => item.id === platform);
  if (
    !guide ||
    typeof handle !== "string" ||
    !/^[A-Za-z0-9_.-]{1,80}$/.test(handle)
  )
    return null;
  if (
    ["luogu", "nowcoder"].includes(platform) &&
    !/^[1-9][0-9]{0,11}$/.test(handle)
  )
    return null;
  return guide.url.slice(0, -guide.example.length) + encodeURIComponent(handle);
}

export function ojSettingsUrl(platform: string, handle: unknown) {
  if (["luogu", "nowcoder"].includes(platform))
    return ojProfileUrl(platform, handle);
  return ojPlatforms.find((guide) => guide.id === platform)?.settings || null;
}
