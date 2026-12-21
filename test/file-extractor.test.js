import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, deflateSync } from "node:zlib";
import {
    extractAttachmentContent,
    extractPdfText,
    isSupportedUploadFile,
    summarizeCsvOrTsv
} from "../src/utils/file-extractor.js";

function createTestZip(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const { name, content } of files) {
        const nameBuf = Buffer.from(name, "utf8");
        const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
        const compBuf = deflateRawSync(rawBuf);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(8, 8);
        local.writeUInt32LE(compBuf.length, 18);
        local.writeUInt32LE(rawBuf.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        localParts.push(local, nameBuf, compBuf);

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(8, 10);
        central.writeUInt32LE(compBuf.length, 20);
        central.writeUInt32LE(rawBuf.length, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt32LE(offset, 42);
        centralParts.push(central, nameBuf);

        offset += 30 + nameBuf.length + compBuf.length;
    }

    const centralDir = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(files.length, 8);
    eocd.writeUInt16LE(files.length, 10);
    eocd.writeUInt32LE(centralDir.length, 12);
    eocd.writeUInt32LE(offset, 16);

    return Buffer.concat([...localParts, centralDir, eocd]);
}

test("isSupportedUploadFile accepts code, config, office, pdf, and image formats", () => {
    for (const file of ["main.cpp", "report.pdf", "spec.docx", "data.xlsx", "deck.pptx", "nb.ipynb", "table.csv", "Dockerfile", "photo.png"]) {
        assert.equal(isSupportedUploadFile(file), true, file);
    }
    assert.equal(isSupportedUploadFile("malware.exe", "application/x-msdownload"), false);
});

test("extractAttachmentContent extracts DOCX paragraphs cleanly", () => {
    const docx = createTestZip([
        {
            name: "word/document.xml",
            content: "<w:document><w:body><w:p><w:r><w:t>Привет Forma</w:t></w:r></w:p><w:p><w:r><w:t>Вторая строка &amp; тест</w:t></w:r></w:p></w:body></w:document>"
        }
    ]);
    const res = extractAttachmentContent("doc.docx", "application/octet-stream", docx);
    assert.equal(res.kind, "code");
    assert.match(res.text, /Привет Forma/);
    assert.match(res.text, /Вторая строка & тест/);
});

test("extractAttachmentContent extracts XLSX sheets and shared strings", () => {
    const xlsx = createTestZip([
        {
            name: "xl/workbook.xml",
            content: '<workbook><sheets><sheet name="Продажи" sheetId="1"/></sheets></workbook>'
        },
        {
            name: "xl/sharedStrings.xml",
            content: "<sst><si><t>Товар</t></si><si><t>PS5</t></si></sst>"
        },
        {
            name: "xl/worksheets/sheet1.xml",
            content: '<worksheet><sheetData><row><c t="s"><v>0</v></c><c><v>Цена</v></c></row><row><c t="s"><v>1</v></c><c><v>27999</v></c></row></sheetData></worksheet>'
        }
    ]);
    const res = extractAttachmentContent("sales.xlsx", "application/octet-stream", xlsx);
    assert.match(res.text, /Лист: Продажи/);
    assert.match(res.text, /PS5 \| 27999/);
});

test("extractAttachmentContent extracts Jupyter notebooks and CSV summaries", () => {
    const ipynb = JSON.stringify({
        metadata: { kernelspec: { language: "python" } },
        cells: [
            { cell_type: "markdown", source: ["# Анализ"] },
            { cell_type: "code", source: ["print(42)"], outputs: [{ text: ["42\n"] }] }
        ]
    });
    const nbRes = extractAttachmentContent("demo.ipynb", "application/json", Buffer.from(ipynb, "utf8"));
    assert.match(nbRes.text, /# Анализ/);
    assert.match(nbRes.text, /print\(42\)/);

    const csvSummary = summarizeCsvOrTsv("name,price\nPS5,29000\nXbox,21000\n", ",");
    assert.match(csvSummary, /3 строк, колонок: 2: name, price/);
});

test("extractPdfText extracts FlateDecode text streams", () => {
    const streamData = deflateSync(Buffer.from("BT /F1 12 Tf 72 720 Td (Hello Forma PDF) Tj ET", "latin1"));
    const pdfBuf = Buffer.concat([
        Buffer.from("%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length 99 >>\nstream\n", "latin1"),
        streamData,
        Buffer.from("\nendstream\nendobj\n%%EOF", "latin1")
    ]);
    const text = extractPdfText(pdfBuf);
    assert.match(text, /Hello Forma PDF/);
});
