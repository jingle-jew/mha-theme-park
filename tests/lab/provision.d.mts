export const base: string;
export interface Credentials { username: string; password: string }
export const labCredentials: Credentials;
export const viewerCredentials: Credentials;
export interface Tokens { access_token: string; refresh_token: string; hassUrl: string; clientId: string; expires: number }
export interface LabSocket {
  call<T = unknown>(message: Record<string, unknown>): Promise<T>;
  close(): void;
}
export function login(credentials?: Credentials): Promise<Tokens>;
export function connect(tokens: Tokens): Promise<LabSocket>;
export function provision(install?: boolean): Promise<void>;
export function installIntegration(tokens: Tokens): Promise<void>;
export function uninstallIntegration(tokens: Tokens, entry: string): Promise<void>;
