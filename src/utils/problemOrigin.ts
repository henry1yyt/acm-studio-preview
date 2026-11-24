export function problemOrigin(platform: string, key: string): string | null {
  const value = key.startsWith(platform + ":")
    ? key.slice(platform.length + 1)
    : key;
  if (platform === "luogu" && /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(value))
    return "https://www.luogu.com.cn/problem/" + value;
  if (platform === "nowcoder" && /^[1-9]\d{0,14}$/.test(value))
    return "https://ac.nowcoder.com/acm/problem/" + value;
  if (platform === "nowcoder" && /^[a-f0-9]{32}$/.test(value))
    return "https://www.nowcoder.com/practice/" + value;
  if (platform === "codeforces") {
    const m =
      /^([1-9]\d{0,9})([A-Za-z][A-Za-z0-9]{0,9}|\/[0-9][A-Za-z0-9]{0,9})$/.exec(
        value,
      );
    if (m)
      return `https://codeforces.com/problemset/problem/${m[1]}/${m[2]!.replace(/^\//, "")}`;
  }
  if (
    platform === "atcoder" &&
    /^[A-Za-z0-9-]+_[A-Za-z0-9]+$/.test(value) &&
    value.length <= 80
  )
    return `https://atcoder.jp/contests/${value.slice(0, value.lastIndexOf("_"))}/tasks/${value}`;
  if (platform === "qoj") {
    if (/^[1-9]\d{0,11}$/.test(value)) return "https://qoj.ac/problem/" + value;
    const contest = /^([1-9]\d{0,11})-([1-9]\d{0,11})$/.exec(value);
    if (contest)
      return `https://qoj.ac/contest/${contest[1]}/problem/${contest[2]}`;
  }
  return null;
}
