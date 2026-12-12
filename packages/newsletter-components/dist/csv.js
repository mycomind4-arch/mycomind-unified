/** RFC-4180-style parser for ordinary CSV exports, including quoted commas and newlines. */
export function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < text.length; i += 1) {
        const char = text[i];
        if (char === '"' && quoted && text[i + 1] === '"') {
            cell += '"';
            i += 1;
        }
        else if (char === '"')
            quoted = !quoted;
        else if (char === "," && !quoted) {
            row.push(cell);
            cell = "";
        }
        else if ((char === "\n" || char === "\r") && !quoted) {
            if (char === "\r" && text[i + 1] === "\n")
                i += 1;
            row.push(cell);
            cell = "";
            if (row.some(value => value.trim()))
                rows.push(row);
            row = [];
        }
        else
            cell += char;
    }
    row.push(cell);
    if (row.some(value => value.trim()))
        rows.push(row);
    return rows;
}
export function parseSubscriberCsv(text) {
    const table = parseCsv(text);
    if (table.length < 2)
        return { rows: [], errors: ["CSV must include a header and at least one subscriber."] };
    const headers = table[0].map(value => value.trim().toLowerCase());
    const emailIndex = headers.indexOf("email");
    if (emailIndex < 0)
        return { rows: [], errors: ["A column named email is required."] };
    const nameIndex = headers.findIndex(value => ["name", "first name", "full name"].includes(value));
    const tagsIndex = headers.indexOf("tags");
    const rows = [];
    const errors = [];
    table.slice(1).forEach((cells, index) => {
        const email = (cells[emailIndex] ?? "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.push(`Row ${index + 2}: invalid or missing email.`);
            return;
        }
        rows.push({
            email,
            ...(nameIndex >= 0 && cells[nameIndex]?.trim() ? { name: cells[nameIndex].trim() } : {}),
            ...(tagsIndex >= 0 && cells[tagsIndex]?.trim() ? { tags: cells[tagsIndex].split(/[;|]/).map(tag => tag.trim()).filter(Boolean) } : {})
        });
    });
    return { rows, errors };
}
//# sourceMappingURL=csv.js.map