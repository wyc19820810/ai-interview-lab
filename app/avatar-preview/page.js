"use client";

import InterviewerAvatar from "../../frontend/components/InterviewerAvatar";

export default function AvatarPreviewPage() {
  const card = "rounded-2xl bg-white p-8 shadow-lg ring-1 ring-black/5";
  return (
    <div className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-2 text-center text-2xl font-bold text-gray-900">面试官头像预览</h1>
        <p className="mb-10 text-center text-sm text-gray-500">普通模式（单人）与压力面模式（三人）对比</p>

        <div className="grid gap-8 md:grid-cols-2">
          <section className={card}>
            <h2 className="mb-6 text-center text-lg font-semibold text-gray-900">普通模式</h2>
            <div className="flex items-end justify-center" style={{ minHeight: 200 }}>
              <InterviewerAvatar stressMode={false} size="lg" />
            </div>
            <p className="mt-6 text-center text-xs text-gray-400">语音模式大图（lg）</p>
            <div className="mt-4 flex items-end justify-center" style={{ minHeight: 130 }}>
              <InterviewerAvatar stressMode={false} size="sm" />
            </div>
            <p className="mt-4 text-center text-xs text-gray-400">文字模式小图（sm）</p>
          </section>

          <section className={card}>
            <h2 className="mb-6 text-center text-lg font-semibold text-gray-900">压力面模式</h2>
            <div className="flex items-end justify-center" style={{ minHeight: 200 }}>
              <InterviewerAvatar stressMode={true} size="lg" />
            </div>
            <p className="mt-6 text-center text-xs text-gray-400">语音模式大图（lg）</p>
            <div className="mt-4 flex items-end justify-center" style={{ minHeight: 130 }}>
              <InterviewerAvatar stressMode={true} size="sm" />
            </div>
            <p className="mt-4 text-center text-xs text-gray-400">文字模式大小（sm）</p>
          </section>
        </div>
      </div>
    </div>
  );
}
