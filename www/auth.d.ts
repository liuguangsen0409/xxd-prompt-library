declare module '#auth-utils' {
  interface User {
    id: string;
    nickname: string;
  }

  interface UserSession {
    loggedInAt?: string;
  }
}

export {};
