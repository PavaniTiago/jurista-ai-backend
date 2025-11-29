export type Result<L, R> = Left<L> | Right<R>;

export class Left<L> {
  readonly value: L;
  readonly isLeft = true;
  readonly isRight = false;

  constructor(value: L) {
    this.value = value;
  }

  map<T>(_fn: (value: never) => T): Result<L, T> {
    return this as any;
  }

  flatMap<T>(_fn: (value: never) => Result<L, T>): Result<L, T> {
    return this as any;
  }
}

export class Right<R> {
  readonly value: R;
  readonly isLeft = false;
  readonly isRight = true;

  constructor(value: R) {
    this.value = value;
  }

  map<T>(fn: (value: R) => T): Result<never, T> {
    return new Right(fn(this.value));
  }

  flatMap<L, T>(fn: (value: R) => Result<L, T>): Result<L, T> {
    return fn(this.value);
  }
}

export const left = <L>(value: L): Left<L> => new Left(value);
export const right = <R>(value: R): Right<R> => new Right(value);

export const isLeft = <L, R>(result: Result<L, R>): result is Left<L> => result.isLeft;
export const isRight = <L, R>(result: Result<L, R>): result is Right<R> => result.isRight;
