import type { ReviewProblem } from "../api/client";

export type ProblemImportEntry = {
  platform: string;
  original_id: string;
  title: string;
  notes: string;
};
const names: Record<string, string> = {
  洛谷: "luogu",
  luogu: "luogu",
  cf: "codeforces",
  codeforces: "codeforces",
  atcoder: "atcoder",
  牛客: "nowcoder",
  nowcoder: "nowcoder",
  qoj: "qoj",
};
export const importPlatforms = [
  "luogu",
  "codeforces",
  "atcoder",
  "nowcoder",
  "qoj",
];
function normalize(platform: string, id: string) {
  if (platform === "luogu")
    id =
      id.slice(0, 3).toUpperCase() === "AT_"
        ? "AT_" + id.slice(3).toLowerCase()
        : id.toUpperCase();
  if (platform === "codeforces") id = id.toUpperCase();
  if (["atcoder", "nowcoder"].includes(platform)) id = id.toLowerCase();
  const patterns: Record<string, RegExp> = {
    luogu: /^(?:[PBU]\d+|UVA\d+|CF\d+[A-Z][0-9]?|AT_[a-z0-9_]+)$/,
    codeforces: /^[1-9]\d{0,9}(?:[A-Z][A-Z0-9]{0,9}|\/[0-9][A-Z0-9]{0,9})$/,
    atcoder: /^[a-z][a-z0-9_-]*_[a-z0-9_]+$/,
    nowcoder: /^(?:[a-f0-9]{32}|[1-9]\d{0,14})$/,
    qoj: /^[1-9]\d{0,11}(?:-[1-9]\d{0,11})?$/,
  };
  if (id.length > 80 || !patterns[platform]?.test(id))
    throw Error("题号与平台格式不符");
  return { platform, original_id: id };
}
function reference(value: string, platform: string) {
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      throw Error("请使用官方 HTTPS 题目链接");
    let match: RegExpExecArray | null;
    if (
      ["www.luogu.com.cn", "luogu.com.cn"].includes(url.hostname) &&
      (match = /^\/problem\/([^/]+)\/?$/.exec(url.pathname))
    )
      return normalize("luogu", match[1]!);
    if (["codeforces.com", "www.codeforces.com"].includes(url.hostname)) {
      match =
        /^\/(?:problemset\/problem|contest|gym)\/([1-9]\d*)\/(?:problem\/)?([A-Za-z0-9]+)\/?$/.exec(
          url.pathname,
        );
      if (match)
        return normalize(
          "codeforces",
          match[1] + (/^\d/.test(match[2]!) ? "/" : "") + match[2],
        );
    }
    if (
      url.hostname === "atcoder.jp" &&
      (match = /^\/contests\/[^/]+\/tasks\/([^/]+)\/?$/.exec(url.pathname))
    )
      return normalize("atcoder", match[1]!);
    if (
      url.hostname === "ac.nowcoder.com" &&
      (match = /^\/acm\/problem\/([^/]+)\/?$/.exec(url.pathname))
    )
      return normalize("nowcoder", match[1]!);
    if (
      ["www.nowcoder.com", "nowcoder.com"].includes(url.hostname) &&
      (match = /^\/practice\/([a-fA-F0-9]{32})\/?$/.exec(url.pathname))
    )
      return normalize("nowcoder", match[1]!);
    if (url.hostname === "qoj.ac") {
      if ((match = /^\/problem\/([1-9]\d*)\/?$/.exec(url.pathname)))
        return normalize("qoj", match[1]!);
      if (
        (match = /^\/contest\/([1-9]\d*)\/problem\/([1-9]\d*)\/?$/.exec(
          url.pathname,
        ))
      )
        return normalize("qoj", match[1] + "-" + match[2]);
    }
    throw Error("无法识别题目链接，请使用具体题目的官方地址");
  }
  const qualified = /^([a-z]+):(.+)$/i.exec(value);
  return normalize(
    qualified ? names[qualified[1]!.toLowerCase()] || "" : platform,
    qualified ? qualified[2]! : value,
  );
}
function tableRows(text: string): string[][] {
  const separator = text.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === '"' && !cell && !closed) quoted = true;
    else if (c === separator || c === "\n" || c === "\r") {
      row.push(cell.trim());
      cell = "";
      closed = false;
      if (c !== separator) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else {
      if (closed && c.trim()) throw Error("CSV 引号后应为分隔符或换行");
      if (!closed) cell += c;
    }
    if (rows.length > 101) throw Error("每次最多导入100题");
  }
  if (quoted) throw Error("CSV 引号未闭合");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function parseProblemImport(
  text: string,
  platform: string,
  mode: string,
  max = 100,
) {
  const entries: ProblemImportEntry[] = [],
    errors: string[] = [];
  let duplicates = 0;
  if (text.length > 60000)
    return { entries, errors: ["导入内容过长，请分批整理"], duplicates };
  text = text.replace(/^\uFEFF/, "").trim();
  if (!text) return { entries, errors, duplicates };
  let records: {
    value: string;
    platform: string;
    title: string;
    notes: string;
    line: number;
  }[] = [];
  try {
    if (mode === "table") {
      const rows = tableRows(text);
      const aliases: Record<string, string> = {
        platform: "platform",
        平台: "platform",
        id: "id",
        original_id: "id",
        题号: "id",
        链接: "id",
        url: "id",
        title: "title",
        题名: "title",
        标题: "title",
        notes: "notes",
        备注: "notes",
        反思: "notes",
      };
      const header =
        rows[0]?.map((v) => aliases[v.trim().toLowerCase()] || "") || [];
      const hasHeader = header.includes("id");
      const columns = hasHeader ? header : ["id", "title", "notes"];
      if (hasHeader) rows.shift();
      records = rows.map((r, i) => {
        if (
          r.length > columns.length ||
          columns.filter(Boolean).length !==
            new Set(columns.filter(Boolean)).size
        )
          throw Error("表格列名重复或列数不匹配");
        const at = (name: string) => r[columns.indexOf(name)] || "";
        return {
          value: at("id"),
          platform: at("platform")
            ? names[at("platform").toLowerCase()] || "invalid"
            : platform,
          title: at("title"),
          notes: at("notes"),
          line: i + (hasHeader ? 2 : 1),
        };
      });
    } else
      records = text
        .split(/[\s,，;；]+/u)
        .filter(Boolean)
        .map((value, i) => ({
          value,
          platform,
          title: "",
          notes: "",
          line: i + 1,
        }));
    if (records.length > 100) throw Error("每次最多导入100题");
    const seen = new Set<string>();
    for (const r of records) {
      try {
        if (mode === "links" && !/^https:\/\//i.test(r.value))
          throw Error("请填写完整 HTTPS 题目链接");
        const ref = reference(r.value, r.platform),
          key = ref.platform + ":" + ref.original_id;
        if (r.title.length > 160 || r.notes.length > 1000)
          throw Error("题名最多160字、逐题备注最多1000字");
        if (seen.has(key)) {
          duplicates++;
          continue;
        }
        seen.add(key);
        entries.push({
          ...ref,
          title: r.title || ref.original_id,
          notes: r.notes,
        });
      } catch (e) {
        errors.push(`第 ${r.line} 项：${(e as Error).message}`);
      }
    }
    if (entries.length > max) errors.push(`本次最多可加入 ${max} 题`);
  } catch (e) {
    errors.push((e as Error).message);
  }
  return { entries, errors, duplicates };
}
export function serializeProblemLinks(links: ReviewProblem[]) {
  return links.map((p) =>
    p.problem_id > 0
      ? { problem_id: p.problem_id, notes: p.notes }
      : {
          platform: p.platform,
          original_id: p.key,
          title: p.title,
          notes: p.notes,
        },
  );
}
