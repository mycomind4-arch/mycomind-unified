// Field ids may use kebab/snake/dotted form or lower-camelCase. Keep the first
// character lowercase so ids remain stable and URL/JSON friendly.
const FIELD_ID = /^[a-z][A-Za-z0-9._-]{1,63}$/;
export function validateWorkflowField(field) {
    const errors = [];
    if (!FIELD_ID.test(field.id)) {
        errors.push(`field ${field.id || "(empty)"} has invalid id`);
    }
    if (!field.label.trim()) {
        errors.push(`field ${field.id} requires a label`);
    }
    if (field.maxLength !== undefined &&
        (!Number.isInteger(field.maxLength) ||
            field.maxLength < 1 ||
            field.maxLength > 100_000)) {
        errors.push(`field ${field.id} has invalid maxLength`);
    }
    if (field.min !== undefined &&
        (!Number.isFinite(field.min) ||
            (field.max !== undefined && field.min > field.max))) {
        errors.push(`field ${field.id} has invalid minimum`);
    }
    if (field.max !== undefined && !Number.isFinite(field.max)) {
        errors.push(`field ${field.id} has invalid maximum`);
    }
    if (field.type === "select") {
        if (!field.options || field.options.length < 2) {
            errors.push(`select field ${field.id} requires at least two options`);
        }
        else {
            const values = field.options.map((option) => option.value);
            if (values.some((value) => !value.trim())) {
                errors.push(`select field ${field.id} contains an empty option value`);
            }
            if (new Set(values).size !== values.length) {
                errors.push(`select field ${field.id} contains duplicate option values`);
            }
        }
    }
    else if (field.options?.length) {
        errors.push(`field ${field.id} may define options only when type is select`);
    }
    return errors;
}
export function validateWorkflowFields(fields) {
    const errors = [];
    const ids = new Set();
    for (const field of fields) {
        errors.push(...validateWorkflowField(field));
        if (ids.has(field.id))
            errors.push(`duplicate workflow field: ${field.id}`);
        ids.add(field.id);
    }
    return errors;
}
function common(input) {
    return {
        id: input.id,
        label: input.label,
        required: input.required ?? false,
        origin: input.origin ?? "user",
        hint: input.hint,
        placeholder: input.placeholder,
        sensitive: input.sensitive,
    };
}
export function personNameField(input) {
    return { ...common(input), type: "person_name", maxLength: 200 };
}
export function postalAddressField(input) {
    return { ...common(input), type: "postal_address" };
}
export function dateField(input) {
    return { ...common(input), type: "date" };
}
export function moneyField(input) {
    return { ...common(input), type: "money", maxLength: 128 };
}
export function referenceNumberField(input) {
    return { ...common(input), type: "reference", maxLength: 200 };
}
export function textField(input) {
    return {
        ...common(input),
        type: "text",
        maxLength: input.maxLength ?? 500,
    };
}
export function longTextField(input) {
    return {
        ...common(input),
        type: "textarea",
        maxLength: input.maxLength ?? 10_000,
    };
}
export function checkboxField(input) {
    return { ...common(input), type: "checkbox" };
}
export function selectField(input) {
    return { ...common(input), type: "select", options: [...input.options] };
}
