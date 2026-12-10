declare module 'formidable' {
  import type { IncomingMessage } from 'node:http';

  export interface FormidableFile {
    filepath: string;
    originalFilename: string | null;
    mimetype: string | null;
    size: number;
  }

  export interface FormidableFields {
    [key: string]: string | string[] | undefined;
  }

  export interface FormidableFiles {
    [key: string]: FormidableFile | FormidableFile[] | undefined;
  }

  export interface FormidableOptions {
    uploadDir?: string;
    maxFileSize?: number;
    maxTotalFileSize?: number;
    maxFiles?: number;
    multiples?: boolean;
    allowEmptyFiles?: boolean;
    minFileSize?: number;
  }

  export interface Formidable {
    parse(request: IncomingMessage): Promise<[FormidableFields, FormidableFiles]>;
  }

  export function formidable(options?: FormidableOptions): Formidable;
}
