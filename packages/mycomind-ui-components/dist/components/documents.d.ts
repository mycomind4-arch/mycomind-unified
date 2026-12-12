import * as React from "react";
export interface UploadFile {
    file: File;
    errors: string[];
}
export declare function FileDropzone({ onFiles, accept, multiple, maxSizeBytes, disabled, label, description, className }: {
    onFiles: (files: UploadFile[]) => void;
    accept?: string;
    multiple?: boolean;
    maxSizeBytes?: number;
    disabled?: boolean;
    label?: string;
    description?: string;
    className?: string;
}): React.JSX.Element;
export declare function DocumentWorkspace({ toolbar, viewer, inspector, className }: {
    toolbar?: React.ReactNode;
    viewer: React.ReactNode;
    inspector?: React.ReactNode;
    className?: string;
}): React.JSX.Element;
export declare function DocumentPageList({ pages, selectedPage, onSelect }: {
    pages: Array<{
        id: string;
        label: string;
        thumbnail?: React.ReactNode;
    }>;
    selectedPage: string;
    onSelect: (id: string) => void;
}): React.JSX.Element;
export declare function ReviewNote({ author, date, children, tone }: {
    author: string;
    date?: string;
    children: React.ReactNode;
    tone?: "neutral" | "warning" | "success";
}): React.JSX.Element;
//# sourceMappingURL=documents.d.ts.map