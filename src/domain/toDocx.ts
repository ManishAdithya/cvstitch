import type { ResumeDocument, TextLink } from "./resolveResume";
import { zip } from "./zip";

const NAMES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
/** XML cannot hold most control characters or half of a surrogate pair, not even escaped. */
const escape = (text: string) =>
  text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "")
    .replace(/[&<>"]/g, (char) => NAMES[char] ?? char);

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/** Word measures in twentieths of a point. */
const mm = (value: number) => Math.round((value / 25.4) * 1440);
const WIDTH = mm(210 - 32);
const FONT = "Cambria";

const run = (text: string, props = "") => `<w:r>${props && `<w:rPr>${props}</w:rPr>`}<w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
const paragraph = (style: string, content: string, props = "") => `<w:p><w:pPr><w:pStyle w:val="${style}"/>${props}</w:pPr>${content}</w:p>`;

/** `size` is in half points. */
const style = (id: string, name: string, paragraphProps: string, runProps = "") =>
  `<w:style w:type="paragraph" w:styleId="${id}"${id === "Normal" ? ' w:default="1"' : ""}><w:name w:val="${name}"/>${id === "Normal" ? "" : '<w:basedOn w:val="Normal"/>'}<w:qFormat/><w:pPr>${paragraphProps}</w:pPr><w:rPr>${runProps}</w:rPr></w:style>`;

/** Real headings, lists and links, so people can edit it and software can read it. */
export function docxFiles(doc: ResumeDocument): Record<string, string> {
  const targets: string[] = [];
  const link = ({ text, href }: TextLink) => {
    if (!href) return run(text);
    targets.push(href);
    return `<w:hyperlink r:id="link${targets.length}">${run(text, '<w:rStyle w:val="Hyperlink"/><w:b w:val="0"/>')}</w:hyperlink>`;
  };
  const line = (items: TextLink[]) => (items.length ? [paragraph("Contact", items.map(link).join(run("  |  ")))] : []);

  const body = [...(doc.name ? [paragraph("Title", run(doc.name))] : []), ...line(doc.contact), ...line(doc.links)];
  for (const section of doc.sections) {
    body.push(paragraph("Heading1", run(section.title)));
    if (section.text) body.push(paragraph("Normal", run(section.text)));
    for (const group of section.groups) body.push(paragraph("Normal", (group.label ? run(`${group.label}: `, "<w:b/>") : "") + run(group.items.join(", "))));
    for (const entry of section.entries) {
      const links = entry.links.map((item, i) => run(i ? " | " : " ", '<w:b w:val="0"/>') + link(item)).join("");
      const aside = entry.aside ? `<w:r><w:tab/></w:r>${run(entry.aside, '<w:b w:val="0"/>')}` : "";
      const alone = !entry.detail && !entry.bullets.length;
      if (entry.title || links || aside) body.push(paragraph("Heading2", run(entry.title) + links + aside, alone ? '<w:keepNext w:val="0"/>' : ""));
      if (entry.detail) body.push(paragraph("Normal", run(entry.detail)));
      for (const bullet of entry.bullets) body.push(paragraph("ListBullet", run(bullet.text)));
    }
  }

  const relation = (id: string, type: string, target: string, extra = "") => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"${extra}/>`;
  const relations = (content: string) => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${content}</Relationships>`;
  const part = (name: string, type: string) => `<Override PartName="/${name}" ContentType="${type}"/>`;
  return {
    "[Content_Types].xml": `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part("word/document.xml", `${TYPE}.document.main+xml`)}${part("word/styles.xml", `${TYPE}.styles+xml`)}${part("word/numbering.xml", `${TYPE}.numbering+xml`)}</Types>`,
    "_rels/.rels": relations(relation("doc", "officeDocument", "word/document.xml")),
    "word/_rels/document.xml.rels": relations(relation("styles", "styles", "styles.xml") + relation("numbering", "numbering", "numbering.xml") + targets.map((href, i) => relation(`link${i + 1}`, "hyperlink", escape(href), ' TargetMode="External"')).join("")),
    "word/document.xml": `${HEAD}<w:document ${W} xmlns:r="${OFFICE}"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="${mm(210)}" w:h="${mm(297)}"/><w:pgMar w:top="${mm(14)}" w:right="${mm(16)}" w:bottom="${mm(14)}" w:left="${mm(16)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml": `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/><w:color w:val="16181D"/><w:sz w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>${[
      style("Normal", "Normal", '<w:spacing w:before="0" w:after="0" w:line="259" w:lineRule="auto"/>'),
      style("Title", "Title", '<w:spacing w:line="240" w:lineRule="auto"/><w:jc w:val="center"/>', '<w:b/><w:sz w:val="50"/>'),
      style("Contact", "Contact", '<w:spacing w:before="40"/><w:jc w:val="center"/>'),
      style("Heading1", "heading 1", `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="16181D"/></w:pBdr><w:spacing w:before="${doc.gap * 20}" w:after="70"/><w:outlineLvl w:val="0"/>`, '<w:b/><w:sz w:val="23"/>'),
      style("Heading2", "heading 2", `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${WIDTH}"/></w:tabs><w:spacing w:before="60"/><w:outlineLvl w:val="1"/>`, "<w:b/>"),
      style("ListBullet", "List Bullet", '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'),
    ].join("")}<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="1A3FAE"/><w:u w:val="single"/></w:rPr></w:style></w:styles>`,
    "word/numbering.xml": `${HEAD}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="290" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
  };
}

export const toDocx = (doc: ResumeDocument) => zip(docxFiles(doc));
export const DOCX_TYPE = `${TYPE}.document`;
