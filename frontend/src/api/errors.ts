export class ApiError extends Error {
    public readonly status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
        this.name = this.constructor.name;
    }
}

export class AuthError extends Error {
    constructor(message: string) {
        super(message);
        this.name = this.constructor.name;
    }
}