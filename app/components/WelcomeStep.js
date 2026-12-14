"use client";

const POSITIONS = [
  {
    value: "Web前端工程师",
    desc: "HTML / CSS / JavaScript / React 等前端技术",
  },
  {
    value: "Python数据工程师",
    desc: "Python / 数据处理 / ETL / 数据分析",
  },
];

export default function WelcomeStep({ onStart }) {
  return (
    <div className="min-h-screen w-full flex items-center bg-gray-50 px-6 py-12">
      <div className="mx-auto w-full max-w-5xl grid items-center gap-14 md:grid-cols-2">
        <div>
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
            开始
          </button>
        </div>

        <div className="space-y-4">
          {POSITIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onStart(item.value)}
              className="group w-full rounded-2xl bg-gray-200 px-7 py-7 text-left transition hover:bg-gray-300"
            >
              <h2 className="text-xl font-semibold text-gray-900">{item.value}</h2>
              <p className="mt-2 text-sm text-gray-500">{item.desc}</p>
            </button>
          ))}
          <p className="pt-2 text-center text-sm text-gray-400">
            选择岗位，开启你的模拟面试
          </p>
        </div>
      </div>
    </div>
  );
}
