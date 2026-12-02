declare module "express" {
    import { IncomingMessage, ServerResponse } from "node:http";

    export interface Request extends IncomingMessage {
        body?: any;
        params?: Record<string, string>;
        query?: Record<string, any>;
        headers: Record<string, any>;
        cookies?: Record<string, any>;
        signedCookies?: Record<string, any>;
        [key: string]: any;
    }

    export interface Response extends ServerResponse {
        status(code: number): this;
        json(body: any): this;
        send(body: any): this;
        cookie(name: string, val: any, options?: any): this;
        clearCookie(name: string, options?: any): this;
        [key: string]: any;
    }

    export type NextFunction = (err?: any) => void;

    export interface Application {
        (req: IncomingMessage, res: ServerResponse): void;
        use(...handlers: any[]): this;
        get(path: string, ...handlers: any[]): this;
        post(path: string, ...handlers: any[]): this;
        put(path: string, ...handlers: any[]): this;
        delete(path: string, ...handlers: any[]): this;
        listen(port: number, callback?: () => void): any;
        [key: string]: any;
    }

    export interface ExpressFactory {
        (): Application;
        Router(): Application;
        json(options?: any): any;
        urlencoded(options?: any): any;
        static(root: string, options?: any): any;
    }

    const express: ExpressFactory;
    export default express;
}

declare module "cookie-parser" {
    export default function cookieParser(
        secret?: string | string[],
        options?: any
    ): any;
}

declare module "bcryptjs" {
    export function hash(s: string, salt: number | string): Promise<string>;
    export function hashSync(s: string, salt?: number | string): string;
    export function compare(s: string, hash: string): Promise<boolean>;
    export function compareSync(s: string, hash: string): boolean;
    export function genSalt(rounds?: number): Promise<string>;
    export function genSaltSync(rounds?: number): string;
    const bcrypt: {
        hash: typeof hash;
        hashSync: typeof hashSync;
        compare: typeof compare;
        compareSync: typeof compareSync;
        genSalt: typeof genSalt;
        genSaltSync: typeof genSaltSync;
    };
    export default bcrypt;
}
