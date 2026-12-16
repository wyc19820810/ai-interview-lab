"use client";

export default function WelcomeStep({ onStart }) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gray-50 px-6 py-12">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <p className="text-xs font-medium tracking-[0.25em] text-gray-400">
          AI MOCK INTERVIEW
        </p>
        <h1 className="mt-5 text-5xl font-bold leading-tight text-gray-900 md:text-6xl">
          挖掘你的
          <br />
          更多可能
        </h1>
        <p className="mt-5 font-serif text-xl italic text-gray-500">
          Explore your more possibilities.
        </p>
        <button
          type="button"
          onClick={() => onStart()}
          className="mt-10 rounded-full bg-black px-12 py-3.5 text-base font-medium text-white transition hover:bg-gray-800"
        >
          登录
        </button>
      </div>
    </div>
  );
}
