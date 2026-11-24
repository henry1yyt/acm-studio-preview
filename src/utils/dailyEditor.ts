// Keep the plain-text + fenced-code contract shared with the desktop reader.
export function codeInsertion(
  text: string,
  start: number,
  end: number,
  language: string,
) {
  const selected =
    text.slice(start, end) ||
    (language === "python" ? "# 在这里粘贴代码" : "// 在这里粘贴代码");
  const runs = selected.match(/`+/g) || [];
  const fence = "`".repeat(Math.max(3, ...runs.map((run) => run.length + 1)));
  const prefix =
    (start > 0 && text[start - 1] !== "\n" ? "\n" : "") +
    fence +
    language +
    "\n";
  const block =
    prefix + selected + (selected.endsWith("\n") ? "" : "\n") + fence + "\n";
  return {
    text: text.slice(0, start) + block + text.slice(end),
    start: start + prefix.length,
    end: start + prefix.length + selected.length,
  };
}

export function luoguLink(text: string) {
  try {
    const url = new URL(text);
    if (
      url.protocol !== "https:" ||
      !["www.luogu.com.cn", "luogu.com.cn"].includes(url.hostname) ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443") ||
      /[\s\x00-\x1f]/.test(text)
    )
      return null;
    const match = url.pathname.match(
      /^\/problem\/([A-Za-z][A-Za-z0-9_]{0,79})\/?$/,
    );
    return match ? "https://www.luogu.com.cn/problem/" + match[1] : null;
  } catch {
    return null;
  }
}
