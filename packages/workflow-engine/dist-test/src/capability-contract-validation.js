function typeMatches(schemaType, value) {
    if (schemaType === "unknown")
        return true;
    if (schemaType === "null")
        return value === null;
    if (schemaType === "array")
        return Array.isArray(value);
    if (schemaType === "object")
        return value !== null && typeof value === "object" && !Array.isArray(value);
    if (schemaType === "integer")
        return typeof value === "number" && Number.isInteger(value);
    return typeof value === schemaType;
}
function formatMatches(format, value) {
    if (!format || typeof value !== "string")
        return true;
    if (format === "date-time")
        return !Number.isNaN(Date.parse(value));
    if (format === "sha256")
        return /^[a-f0-9]{64}$/i.test(value);
    if (format === "uri") {
        try {
            new URL(value);
            return true;
        }
        catch {
            return false;
        }
    }
    return true;
}
/** Small, dependency-free boundary validator for capability contracts. It is
 * intentionally conservative and leaves domain-specific validation to the
 * owning package. */
export function validateCapabilityValue(schema, value, path = "$") {
    const issues = [];
    if (!typeMatches(schema.type, value)) {
        return [{ path, code: "type", message: `Expected ${schema.type}.` }];
    }
    if (!formatMatches(schema.format, value)) {
        issues.push({ path, code: "format", message: `Value does not match ${schema.format}.` });
    }
    if (schema.type === "object" && value !== null && typeof value === "object" && !Array.isArray(value)) {
        const object = value;
        for (const key of schema.required ?? []) {
            if (!(key in object))
                issues.push({ path: `${path}.${key}`, code: "required", message: "Required property is missing." });
        }
        for (const [key, child] of Object.entries(object)) {
            const childSchema = schema.properties?.[key];
            if (!childSchema) {
                if (schema.additionalProperties === false)
                    issues.push({ path: `${path}.${key}`, code: "unknown_property", message: "Unknown property is not permitted." });
                continue;
            }
            issues.push(...validateCapabilityValue(childSchema, child, `${path}.${key}`));
        }
    }
    if (schema.type === "array" && Array.isArray(value) && schema.items) {
        value.forEach((item, index) => issues.push(...validateCapabilityValue(schema.items, item, `${path}[${index}]`)));
    }
    return issues;
}
export function assertCapabilityValue(schema, value, label = "capability value") {
    const issues = validateCapabilityValue(schema, value);
    if (issues.length > 0)
        throw new Error(`${label} failed contract validation: ${issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
}
