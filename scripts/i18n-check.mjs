// Checks the translations: every text in the code has Hindi and Telugu (messages/*.json), with the same {placeholders} and <tags>,
// and nothing in those files is left over from a text that has gone. Run by CI.
//
//   npm run i18n:check            lists the problems
//   npm run i18n:check -- --fix   removes left-over texts from messages/*.json and sorts them; the missing ones are yours to write
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const LANGUAGES = ["hi", "te"];
const FOLDERS = ["app", "components", "lib"];
const fix = process.argv.includes("--fix");
const list = process.argv.includes("--list"); // prints every key, one JSON string a line

const files = FOLDERS.flatMap((d) => fs.readdirSync(d, { recursive: true }).map((f) => path.join(d, f))).filter((f) => /\.tsx?$/.test(f));

/** key → where it is first used */
const used = new Map();
const problems = [];

for (const file of files) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const at = (node) => `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const add = (key, node) => !used.has(key) && used.set(key, at(node));

  /** The texts an argument can be: a literal, or either side of `a ? "x" : "y"`. Anything else was marked with msg() where it's defined. */
  const texts = (node) => {
    if (!node) return [];
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isParenthesizedExpression(node)) return texts(node.expression);
    if (ts.isConditionalExpression(node)) return [...texts(node.whenTrue), ...texts(node.whenFalse)];
    if (ts.isTemplateExpression(node)) problems.push(`${at(node)}  a \`\${...}\` text can't be looked up: use {placeholders}`);
    return [];
  };

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const [a, b, c] = node.arguments;
      switch (node.expression.text) {
        case "tr":
        case "trx":
        case "msg":
          texts(a).forEach((k) => add(k, node));
          break;
        case "msgs":
          node.arguments.forEach((x) => texts(x).forEach((k) => add(k, x)));
          break;
        case "trn":
          if (b && c && ts.isStringLiteralLike(b) && ts.isStringLiteralLike(c)) add(`${b.text}|${c.text}`, node);
          break;
        case "trSpan":
          [b, c].forEach((x) => texts(x).forEach((k) => add(k, node)));
          break;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

if (list) {
  for (const k of used.keys()) console.log(JSON.stringify(k));
  process.exit(0);
}

const marks = (text) => [...new Set(text.match(/\{\w+\}|<\/?\w+>/g) ?? [])].sort().join(" ");

for (const language of LANGUAGES) {
  const file = `messages/${language}.json`;
  const catalogue = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [key, where] of used) {
    const text = catalogue[key];
    const [one, other] = key.split("|");
    if (text === undefined || text === "" || (Array.isArray(text) && (text.length !== 2 || text.includes("")))) problems.push(`${where}  no ${language}: ${JSON.stringify(key)}`);
    else if (Array.isArray(text) !== (other !== undefined)) problems.push(`${file}  ${other === undefined ? "should be one text" : "should be [one, other]"}: ${JSON.stringify(key)}`);
    else if (other === undefined ? marks(text) !== marks(key) : marks(text[0]) !== marks(one) || marks(text[1]) !== marks(other)) problems.push(`${file}  {placeholders} or <tags> differ: ${JSON.stringify(key)}`);
  }
  const extra = Object.keys(catalogue).filter((k) => !used.has(k));
  if (fix) {
    const kept = Object.fromEntries(Object.entries(catalogue).filter(([k]) => used.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)));
    fs.writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`);
    if (extra.length) console.log(`${file}: removed ${extra.length} left-over text(s)`);
  } else extra.forEach((k) => problems.push(`${file}  not used any more: ${JSON.stringify(k)}`));
}

if (problems.length) {
  console.error(problems.slice(0, 200).join("\n"));
  console.error(`\n${problems.length} problem(s) in ${used.size} texts. See "Languages" in the README.`);
  process.exit(1);
}
console.log(`${used.size} texts, all in ${LANGUAGES.join(" and ")}.`);
