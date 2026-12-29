/* Zero-dependency SVG Diagram (Mermaid) + Chart + CSV Serializer Engine for Forma AI Studio */
(() => {
    const CHART_PALETTE = [
        "#a8e048",
        "#f27455",
        "#4ecdc4",
        "#60a5fa",
        "#c084fc",
        "#f59e0b",
        "#f472b6",
        "#34d399"
    ];

    function escXml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function parseNodeToken(raw) {
        const s = String(raw || "").trim();
        const shapes = [
            { re: /^([A-Za-z0-9_.-]+)\s*\(\(([\s\S]+)\)\)$/, shape: "circle" },
            { re: /^([A-Za-z0-9_.-]+)\s*\{([\s\S]+)\}$/, shape: "diamond" },
            { re: /^([A-Za-z0-9_.-]+)\s*\(([\s\S]+)\)$/, shape: "round" },
            { re: /^([A-Za-z0-9_.-]+)\s*\[([\s\S]+)\]$/, shape: "rect" }
        ];
        for (const item of shapes) {
            const m = s.match(item.re);
            if (m) {
                return {
                    id: m[1],
                    label: m[2].replace(/^["']|["']$/g, "").trim(),
                    shape: item.shape
                };
            }
        }
        const id = s.replace(/[^A-Za-z0-9_.-]/g, "") || s;
        return { id, label: s, shape: "rect" };
    }

    function renderSequenceDiagramSvg(lines) {
        const participants = [];
        const pIndex = new Map();
        const ensureP = (rawName) => {
            const key = String(rawName || "").trim();
            if (!key) return null;
            if (!pIndex.has(key)) {
                pIndex.set(key, participants.length);
                participants.push({ id: key, label: key });
            }
            return pIndex.get(key);
        };
        const messages = [];
        for (const line of lines.slice(1)) {
            const partMatch = line.match(/^participant\s+([A-Za-z0-9_.-]+)(?:\s+as\s+(.+))?$/i);
            if (partMatch) {
                const key = partMatch[1].trim();
                const label = (partMatch[2] || key).trim();
                if (!pIndex.has(key)) {
                    pIndex.set(key, participants.length);
                    participants.push({ id: key, label });
                } else {
                    participants[pIndex.get(key)].label = label;
                }
                continue;
            }
            const msgMatch = line.match(/^([A-Za-z0-9_.\s-]+?)\s*(-->>|->>|-->|->)\s*([A-Za-z0-9_.\s-]+?)\s*:\s*(.+)$/);
            if (msgMatch) {
                const fromIdx = ensureP(msgMatch[1]);
                const toIdx = ensureP(msgMatch[3]);
                if (fromIdx !== null && toIdx !== null) {
                    messages.push({
                        fromIdx,
                        toIdx,
                        dashed: msgMatch[2].startsWith("--"),
                        text: msgMatch[4].trim()
                    });
                }
            }
        }
        if (!participants.length || !messages.length) return null;

        const colWidth = 175;
        const padX = 48;
        const topY = 24;
        const boxH = 38;
        const rowH = 54;
        const svgW = Math.max(460, padX * 2 + (participants.length - 1) * colWidth + 140);
        const svgH = topY + boxH + 24 + messages.length * rowH + 40;
        const xFor = (i) => padX + 70 + i * colWidth;

        const defs = `<defs><marker id="seqArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/></marker></defs>`;
        const actorsSvg = participants.map((p, i) => {
            const cx = xFor(i);
            const w = Math.min(150, Math.max(92, p.label.length * 8 + 24));
            return `
                <line x1="${cx}" y1="${topY + boxH}" x2="${cx}" y2="${svgH - 20}" stroke="currentColor" stroke-opacity="0.22" stroke-dasharray="4 4"/>
                <rect x="${cx - w / 2}" y="${topY}" width="${w}" height="${boxH}" rx="10" fill="rgba(168,224,72,0.14)" stroke="rgba(168,224,72,0.55)" stroke-width="1.5"/>
                <text x="${cx}" y="${topY + 23}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">${escXml(p.label.slice(0, 22))}</text>
            `;
        }).join("");

        const msgsSvg = messages.map((m, idx) => {
            const y = topY + boxH + 34 + idx * rowH;
            const x1 = xFor(m.fromIdx);
            const x2 = xFor(m.toIdx);
            const dash = m.dashed ? ` stroke-dasharray="5 4"` : "";
            if (x1 === x2) {
                return `
                    <path d="M ${x1} ${y} C ${x1 + 52} ${y}, ${x1 + 52} ${y + 24}, ${x1 + 4} ${y + 24}" fill="none" stroke="currentColor" stroke-width="1.6"${dash} marker-end="url(#seqArrow)"/>
                    <text x="${x1 + 10}" y="${y - 6}" font-size="12" fill="currentColor" opacity="0.9">${escXml(m.text.slice(0, 42))}</text>
                `;
            }
            const midX = (x1 + x2) / 2;
            return `
                <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="currentColor" stroke-width="1.6"${dash} marker-end="url(#seqArrow)"/>
                <text x="${midX}" y="${y - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.92">${escXml(m.text.slice(0, 42))}</text>
            `;
        }).join("");

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="forma-diagram-svg">${defs}${actorsSvg}${msgsSvg}</svg>`;
    }

    function renderMermaidSvg(source) {
        const lines = String(source || "")
            .split(/\r?\n/)
            .map((l) => l.replace(/%%.*$/, "").trim())
            .filter(Boolean);
        if (!lines.length) return null;

        if (/^sequenceDiagram\b/i.test(lines[0])) {
            return renderSequenceDiagramSvg(lines);
        }

        let dir = "TD";
        const dirMatch = lines[0].match(/^(?:flowchart|graph)\s+(TD|TB|LR|RL)\b/i);
        if (dirMatch) {
            dir = dirMatch[1].toUpperCase();
        }
        const horizontal = dir === "LR" || dir === "RL";

        const nodes = new Map();
        const edges = [];
        const addNode = (tok) => {
            if (!tok?.id) return;
            const prev = nodes.get(tok.id);
            if (!prev) nodes.set(tok.id, tok);
            else if (tok.label !== tok.id && (prev.label === prev.id || tok.shape !== "rect")) {
                nodes.set(tok.id, tok);
            }
        };

        const bodyLines = dirMatch || /^(?:flowchart|graph)\b/i.test(lines[0]) ? lines.slice(1) : lines;
        for (const rawLine of bodyLines) {
            if (/^(?:subgraph|end|style|classDef|class|linkStyle)\b/i.test(rawLine)) continue;
            const edgeRe = /^(.+?)\s*(-->|-.->|==>|--\s+([^->]+?)\s+-->|->)\s*(?:\|([^|]+)\|\s*)?(.+)$/;
            const m = rawLine.replace(/;\s*$/, "").match(edgeRe);
            if (m) {
                const left = parseNodeToken(m[1]);
                const right = parseNodeToken(m[5]);
                addNode(left);
                addNode(right);
                edges.push({
                    from: left.id,
                    to: right.id,
                    label: (m[4] || m[3] || "").trim(),
                    dashed: m[2].includes("-.-"),
                    thick: m[2].includes("==>")
                });
            } else {
                const single = parseNodeToken(rawLine.replace(/;\s*$/, ""));
                if (single.id && single.label !== single.id) addNode(single);
            }
        }

        if (!nodes.size || !edges.length) return null;

        // Topological layering
        const inDeg = new Map([...nodes.keys()].map((id) => [id, 0]));
        const adj = new Map([...nodes.keys()].map((id) => [id, []]));
        edges.forEach((e) => {
            if (e.from !== e.to) {
                adj.get(e.from)?.push(e.to);
                inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
            }
        });
        const level = new Map();
        const queue = [...inDeg.entries()].filter(([, d]) => d === 0).map(([id]) => id);
        if (!queue.length) queue.push([...nodes.keys()][0]);
        queue.forEach((id) => level.set(id, 0));

        const seen = new Set();
        while (queue.length) {
            const cur = queue.shift();
            if (seen.has(cur)) continue;
            seen.add(cur);
            const curLv = level.get(cur) || 0;
            for (const nxt of adj.get(cur) || []) {
                level.set(nxt, Math.max(level.get(nxt) || 0, curLv + 1));
                queue.push(nxt);
            }
        }
        for (const id of nodes.keys()) {
            if (!level.has(id)) level.set(id, 0);
        }

        const layers = new Map();
        for (const [id, lv] of level.entries()) {
            if (!layers.has(lv)) layers.set(lv, []);
            layers.get(lv).push(id);
        }
        const sortedLevels = [...layers.keys()].sort((a, b) => a - b);
        if (dir === "RL") sortedLevels.reverse();

        const nodeW = 164;
        const nodeH = 48;
        const gapMain = horizontal ? 82 : 68;
        const gapCross = horizontal ? 32 : 34;
        const pad = 34;

        let maxLayerCount = 1;
        layers.forEach((arr) => { if (arr.length > maxLayerCount) maxLayerCount = arr.length; });

        const pos = new Map();
        const totalLayers = sortedLevels.length;
        const crossSpan = maxLayerCount * (horizontal ? nodeH : nodeW) + Math.max(0, maxLayerCount - 1) * gapCross;

        sortedLevels.forEach((lv, lIdx) => {
            const ids = layers.get(lv);
            const layerSpan = ids.length * (horizontal ? nodeH : nodeW) + Math.max(0, ids.length - 1) * gapCross;
            const crossStart = pad + (crossSpan - layerSpan) / 2;
            ids.forEach((id, iIdx) => {
                if (horizontal) {
                    pos.set(id, {
                        x: pad + lIdx * (nodeW + gapMain),
                        y: crossStart + iIdx * (nodeH + gapCross)
                    });
                } else {
                    pos.set(id, {
                        x: crossStart + iIdx * (nodeW + gapCross),
                        y: pad + lIdx * (nodeH + gapMain)
                    });
                }
            });
        });

        const svgW = horizontal
            ? pad * 2 + totalLayers * nodeW + Math.max(0, totalLayers - 1) * gapMain
            : pad * 2 + crossSpan;
        const svgH = horizontal
            ? pad * 2 + crossSpan
            : pad * 2 + totalLayers * nodeH + Math.max(0, totalLayers - 1) * gapMain;

        const defs = `<defs><marker id="flowArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="currentColor"/></marker></defs>`;

        const edgesSvg = edges.map((e, i) => {
            const p1 = pos.get(e.from);
            const p2 = pos.get(e.to);
            if (!p1 || !p2) return "";
            const x1 = horizontal ? p1.x + nodeW : p1.x + nodeW / 2;
            const y1 = horizontal ? p1.y + nodeH / 2 : p1.y + nodeH;
            const x2 = horizontal ? p2.x : p2.x + nodeW / 2;
            const y2 = horizontal ? p2.y + nodeH / 2 : p2.y;
            const c1x = horizontal ? (x1 + x2) / 2 : x1;
            const c1y = horizontal ? y1 : (y1 + y2) / 2;
            const c2x = horizontal ? (x1 + x2) / 2 : x2;
            const c2y = horizontal ? y2 : (y1 + y2) / 2;
            const d = `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;
            const dash = e.dashed ? ` stroke-dasharray="5 4"` : "";
            const sw = e.thick ? "2.4" : "1.6";
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            const labelEl = e.label
                ? `<rect x="${(x1 + x2) / 2 - 42}" y="${(y1 + y2) / 2 - 11}" width="84" height="20" rx="6" fill="rgba(16,22,19,0.88)" stroke="${color}" stroke-opacity="0.45"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + 3}" text-anchor="middle" font-size="11" fill="currentColor">${escXml(e.label.slice(0, 14))}</text>`
                : "";
            return `<path d="${d}" fill="none" stroke="currentColor" stroke-opacity="0.58" stroke-width="${sw}"${dash} marker-end="url(#flowArrow)"/>${labelEl}`;
        }).join("");

        const nodesSvg = [...nodes.values()].map((n, i) => {
            const p = pos.get(n.id);
            const color = CHART_PALETTE[i % CHART_PALETTE.length];
            const cx = p.x + nodeW / 2;
            const cy = p.y + nodeH / 2;
            let shapeEl = "";
            if (n.shape === "diamond") {
                shapeEl = `<polygon points="${cx},${p.y} ${p.x + nodeW},${cy} ${cx},${p.y + nodeH} ${p.x},${cy}" fill="rgba(168,224,72,0.12)" stroke="${color}" stroke-width="1.6"/>`;
            } else {
                const rx = n.shape === "round" || n.shape === "circle" ? "24" : "10";
                shapeEl = `<rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="${rx}" fill="rgba(255,255,255,0.04)" stroke="${color}" stroke-width="1.6"/>`;
            }
            const label = n.label.length > 21 ? `${n.label.slice(0, 20)}…` : n.label;
            return `${shapeEl}<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12.5" font-weight="550" fill="currentColor">${escXml(label)}</text>`;
        }).join("");

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="${svgW}" height="${svgH}" class="forma-diagram-svg">${defs}${edgesSvg}${nodesSvg}</svg>`;
    }

    function parseChartSpec(source) {
        const trimmed = String(source || "").trim();
        if (trimmed.startsWith("{")) {
            try {
                const obj = JSON.parse(trimmed);
                if (obj && Array.isArray(obj.labels)) {
                    const type = ["bar", "line", "pie", "doughnut"].includes(String(obj.type || "").toLowerCase())
                        ? String(obj.type).toLowerCase()
                        : "bar";
                    const tr = typeof window.formaT === "function" ? window.formaT : (s) => s;
                    const datasets = Array.isArray(obj.datasets) && obj.datasets.length
                        ? obj.datasets.map((ds, i) => ({
                            label: String(ds.label || tr(`Серия ${i + 1}`)),
                            data: Array.isArray(ds.data) ? ds.data.map((v) => Number(v) || 0) : []
                        }))
                        : Array.isArray(obj.values)
                            ? [{ label: String(obj.seriesLabel || tr("Значение")), data: obj.values.map((v) => Number(v) || 0) }]
                            : [];
                    if (datasets.length) {
                        return { type, title: String(obj.title || ""), labels: obj.labels.map(String), datasets };
                    }
                }
            } catch {}
        }
        // Pipe fallback: "Label | 42"
        const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const parsed = lines.map((l) => {
            const sep = l.indexOf("|");
            return sep >= 0
                ? { label: l.slice(0, sep).trim(), value: Number(l.slice(sep + 1).replace(/[^\d.-]/g, "")) || 0 }
                : null;
        }).filter(Boolean);
        if (!parsed.length) return null;
        const tr = typeof window.formaT === "function" ? window.formaT : (s) => s;
        return {
            type: "bar",
            title: "",
            labels: parsed.map((x) => x.label),
            datasets: [{ label: tr("Значение"), data: parsed.map((x) => x.value) }]
        };
    }

    function renderChartSvg(source) {
        const spec = parseChartSpec(source);
        if (!spec || !spec.labels.length || !spec.datasets[0]?.data.length) return null;

        const w = 640;
        const h = spec.title ? 310 : 280;
        const titleEl = spec.title
            ? `<text x="${w / 2}" y="26" text-anchor="middle" font-size="14" font-weight="650" fill="currentColor">${escXml(spec.title.slice(0, 64))}</text>`
            : "";

        if (spec.type === "pie" || spec.type === "doughnut") {
            const vals = spec.datasets[0].data.map((v) => Math.max(0, v));
            const total = vals.reduce((a, b) => a + b, 0) || 1;
            const cx = 170;
            const cy = spec.title ? 172 : 148;
            const r = 104;
            const innerR = spec.type === "doughnut" ? 54 : 0;
            let angle = -Math.PI / 2;
            const slices = vals.map((v, i) => {
                const sliceAngle = (v / total) * Math.PI * 2;
                const a1 = angle;
                const a2 = angle + sliceAngle;
                angle = a2;
                const large = sliceAngle > Math.PI ? 1 : 0;
                const x1 = cx + r * Math.cos(a1);
                const y1 = cy + r * Math.sin(a1);
                const x2 = cx + r * Math.cos(a2);
                const y2 = cy + r * Math.sin(a2);
                const color = CHART_PALETTE[i % CHART_PALETTE.length];
                if (innerR > 0) {
                    const ix1 = cx + innerR * Math.cos(a2);
                    const iy1 = cy + innerR * Math.sin(a2);
                    const ix2 = cx + innerR * Math.cos(a1);
                    const iy2 = cy + innerR * Math.sin(a1);
                    return `<path d="M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${large} 0 ${ix2} ${iy2} Z" fill="${color}" fill-opacity="0.88" stroke="rgba(0,0,0,0.22)" stroke-width="1"/>`;
                }
                return `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z" fill="${color}" fill-opacity="0.88" stroke="rgba(0,0,0,0.22)" stroke-width="1"/>`;
            }).join("");

            const legend = spec.labels.slice(0, 8).map((lbl, i) => {
                const v = vals[i] ?? 0;
                const pct = Math.round((v / total) * 100);
                const ly = (spec.title ? 82 : 58) + i * 26;
                const color = CHART_PALETTE[i % CHART_PALETTE.length];
                return `<rect x="330" y="${ly - 10}" width="12" height="12" rx="3" fill="${color}"/><text x="350" y="${ly}" font-size="12.5" fill="currentColor">${escXml(lbl.slice(0, 22))} — ${v} (${pct}%)</text>`;
            }).join("");

            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="forma-diagram-svg">${titleEl}${slices}${legend}</svg>`;
        }

        const padL = 56;
        const padR = 24;
        const padT = spec.title ? 52 : 28;
        const padB = spec.datasets.length > 1 ? 64 : 44;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;
        const allVals = spec.datasets.flatMap((ds) => ds.data);
        const maxVal = Math.max(1, ...allVals);

        const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH - t * plotH;
            const valLabel = Math.round(t * maxVal * 10) / 10;
            return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12"/><text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity="0.6">${valLabel}</text>`;
        }).join("");

        const n = spec.labels.length;
        const stepW = plotW / Math.max(1, n);
        const xLabels = spec.labels.map((lbl, i) => {
            const cx = padL + i * stepW + stepW / 2;
            return `<text x="${cx}" y="${padT + plotH + 18}" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.82">${escXml(lbl.slice(0, 12))}</text>`;
        }).join("");

        let seriesSvg = "";
        if (spec.type === "line") {
            seriesSvg = spec.datasets.map((ds, dIdx) => {
                const color = CHART_PALETTE[dIdx % CHART_PALETTE.length];
                const pts = spec.labels.map((_, i) => {
                    const v = Math.max(0, ds.data[i] ?? 0);
                    return { x: padL + i * stepW + stepW / 2, y: padT + plotH - (v / maxVal) * plotH, v };
                });
                const polyline = pts.map((p) => `${p.x},${p.y}`).join(" ");
                const dots = pts.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="${color}" stroke="#121614" stroke-width="1.5"/><text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.88">${p.v}</text>`).join("");
                return `<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${polyline}"/>${dots}`;
            }).join("");
        } else {
            const dsCount = spec.datasets.length;
            const groupW = stepW * 0.72;
            const barW = Math.max(10, Math.min(44, (groupW - Math.max(0, dsCount - 1) * 4) / dsCount));
            seriesSvg = spec.datasets.map((ds, dIdx) => {
                const color = CHART_PALETTE[dIdx % CHART_PALETTE.length];
                return spec.labels.map((_, i) => {
                    const v = Math.max(0, ds.data[i] ?? 0);
                    const bh = Math.max(3, (v / maxVal) * plotH);
                    const startX = padL + i * stepW + (stepW - (barW * dsCount + Math.max(0, dsCount - 1) * 4)) / 2;
                    const x = startX + dIdx * (barW + 4);
                    const y = padT + plotH - bh;
                    return `<rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="5" fill="${color}" fill-opacity="0.88"/><text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="10.5" fill="currentColor" opacity="0.85">${v}</text>`;
                }).join("");
            }).join("");
        }

        const legend = spec.datasets.length > 1
            ? spec.datasets.map((ds, i) => {
                const lx = padL + i * 145;
                const ly = h - 14;
                return `<rect x="${lx}" y="${ly - 9}" width="10" height="10" rx="2" fill="${CHART_PALETTE[i % CHART_PALETTE.length]}"/><text x="${lx + 15}" y="${ly}" font-size="11.5" fill="currentColor" opacity="0.88">${escXml(ds.label.slice(0, 18))}</text>`;
            }).join("")
            : "";

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="forma-diagram-svg">${titleEl}${gridLines}${seriesSvg}${xLabels}${legend}</svg>`;
    }

    function downloadSvgString(svgMarkup, filename = "forma-diagram.svg") {
        const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function downloadSvgAsPng(svgMarkup, filename = "forma-diagram.png") {
        try {
            const vbMatch = svgMarkup.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/i);
            const w = vbMatch ? Math.round(Number(vbMatch[1])) : 720;
            const h = vbMatch ? Math.round(Number(vbMatch[2])) : 480;
            const scale = 2;
            const isLight = document.documentElement.dataset.theme === "light";
            const styledSvg = svgMarkup.replace(
                /<svg\b([^>]*)>/i,
                `<svg$1 style="color:${isLight ? "#111318" : "#f5f5f5"};font-family:Inter,system-ui,-apple-system,sans-serif">`
            );
            const svgBlob = new Blob([styledSvg], { type: "image/svg+xml;charset=utf-8" });
            const svgUrl = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = w * scale;
                canvas.height = h * scale;
                const ctx = canvas.getContext("2d");
                ctx.scale(scale, scale);
                ctx.drawImage(img, 0, 0, w, h);
                URL.revokeObjectURL(svgUrl);
                canvas.toBlob((pngBlob) => {
                    if (!pngBlob) return;
                    const outUrl = URL.createObjectURL(pngBlob);
                    const a = document.createElement("a");
                    a.href = outUrl;
                    a.download = filename;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(outUrl), 1000);
                }, "image/png");
            };
            img.onerror = () => URL.revokeObjectURL(svgUrl);
            img.src = svgUrl;
        } catch {}
    }

    function buildSvgCard({ kindLabel, rawSource, svgMarkup }) {
        const card = document.createElement("section");
        card.className = "diagram-card";
        const head = document.createElement("div");
        head.className = "code-head diagram-card-head";
        const badge = document.createElement("span");
        badge.textContent = kindLabel;

        const actions = document.createElement("span");
        actions.className = "code-actions";

        const canvasBtn = document.createElement("button");
        canvasBtn.type = "button";
        canvasBtn.className = "canvas-code-btn";
        canvasBtn.innerHTML = '<i class="fa-solid fa-table-columns"></i> Canvas';
        canvasBtn.addEventListener("click", () => {
            if (typeof window.openCodeCanvas === "function") {
                window.openCodeCanvas({
                    button: canvasBtn,
                    language: "svg",
                    source: svgMarkup,
                    title: `Canvas · ${kindLabel}`
                });
            }
        });

        const dlSvgBtn = document.createElement("button");
        dlSvgBtn.type = "button";
        dlSvgBtn.className = "copy-code";
        dlSvgBtn.innerHTML = '<i class="fa-solid fa-download"></i> SVG';
        dlSvgBtn.addEventListener("click", () => downloadSvgString(svgMarkup, `forma-${kindLabel.toLowerCase()}.svg`));

        const dlPngBtn = document.createElement("button");
        dlPngBtn.type = "button";
        dlPngBtn.className = "copy-code";
        dlPngBtn.innerHTML = '<i class="fa-regular fa-image"></i> PNG';
        dlPngBtn.addEventListener("click", () => downloadSvgAsPng(svgMarkup, `forma-${kindLabel.toLowerCase()}.png`));

        const toggleCodeBtn = document.createElement("button");
        toggleCodeBtn.type = "button";
        toggleCodeBtn.className = "copy-code";
        toggleCodeBtn.innerHTML = '<i class="fa-solid fa-code"></i> Код';

        actions.append(canvasBtn, dlSvgBtn, dlPngBtn, toggleCodeBtn);
        head.append(badge, actions);

        const body = document.createElement("div");
        body.className = "diagram-svg-stage";
        body.innerHTML = svgMarkup;

        const rawPre = document.createElement("pre");
        rawPre.className = "diagram-raw-source";
        rawPre.hidden = true;
        rawPre.textContent = rawSource;

        toggleCodeBtn.addEventListener("click", () => {
            const showCode = rawPre.hidden;
            rawPre.hidden = !showCode;
            body.hidden = showCode;
        });

        card.append(head, body, rawPre);
        return card;
    }

    function renderCard(language, source) {
        const lang = String(language || "").toLowerCase();
        if (lang === "mermaid" || ["flowchart", "graph", "diagram"].includes(lang)) {
            const svg = renderMermaidSvg(source);
            if (svg) return buildSvgCard({ kindLabel: "DIAGRAM", rawSource: source, svgMarkup: svg });
        }
        if (lang === "chart") {
            const svg = renderChartSvg(source);
            if (svg) return buildSvgCard({ kindLabel: "CHART", rawSource: source, svgMarkup: svg });
        }
        return null;
    }

    function serializeTableToCsv(tableEl) {
        if (!tableEl) return "";
        const rows = [...tableEl.querySelectorAll("tr")];
        const csvLines = rows.map((row) => {
            const cells = [...row.querySelectorAll("th, td")];
            return cells.map((cell) => {
                const text = (cell.innerText || cell.textContent || "").replace(/\s+/g, " ").trim();
                const escaped = text.replace(/"/g, '""');
                return /[",;\r\n]/.test(escaped) ? `"${escaped}"` : escaped;
            }).join(",");
        });
        return "\uFEFF" + csvLines.join("\r\n");
    }

    window.FormaDiagrams = {
        renderMermaidSvg,
        renderChartSvg,
        renderCard,
        serializeTableToCsv
    };
})();
