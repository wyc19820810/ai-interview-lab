import { requireUser } from "../lib/auth";
import { requestDeepSeek } from "../lib/deepseek";
import {
  getNextQuestionPlan,
  getDifficulty,
  getPositionEvaluation,
  normalizePosition,
  POSITION_VALUES,
} from "../../shared/interview-config";
import {
  BRAIN_TEASER_ANNOUNCEMENT,
  formatChineseBrainTeaserReply,
  normalizeInterviewMessages,
  normalizeInterviewReply,
  validateInterviewMessages,
} from "../lib/messages";
import { buildResumeReference } from "../lib/resume-context";
import { normalizeResumeContext } from "../../shared/resume-config";
import {
  buildQuestionBankPrompt,
  getQuestionBankPromptContext,
} from "../lib/question-bank";
import {
  buildKnowledgeBasePrompt,
  getKnowledgeBasePromptContext,
} from "../lib/knowledge-base";

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const {
    position,
    difficulty,
    stressMode,
    brainTeaser,
    brainTeaserEvery,
    englishMode,
    messages,
    resumeText,
  } = body || {};
  const normalizedPosition = normalizePosition(position);

  if (!POSITION_VALUES.includes(normalizedPosition)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const messageError = validateInterviewMessages(messages, {
    allowEmpty: true,
  });

  if (messageError) {
    return Response.json({ error: messageError }, { status: 400 });
  }

  const resume = normalizeResumeContext(resumeText);

  if (!resume.ok) {
    return Response.json({ error: resume.error }, { status: 400 });
  }

  const candidateName = auth.user.nickname;
  const difficultyOption = getDifficulty(difficulty);
  const evaluation = getPositionEvaluation(normalizedPosition);
  const isStress = stressMode === true;
  const hasBrainTeaser = brainTeaser === true;
  const isEnglish = englishMode === true;
  const history = normalizeInterviewMessages(messages);
  const questionPlan = getNextQuestionPlan({
    brainTeaser: hasBrainTeaser,
    brainTeaserEvery,
    messages: history,
  });

  const toneRule = isStress
    ? "语气要严厉、挑剔，模拟多位面试官的压力面，不断质疑和追问候选人的回答，指出漏洞。"
    : "语气温和、鼓励，对候选人回答得好的地方给予肯定，再自然地继续追问。";

  const brainTeaserRule = !questionPlan.enabled
    ? ""
    : questionPlan.isBrainTeaser
      ? isEnglish
        ? `This interview includes brainteasers, scheduled after every ${questionPlan.every} job questions. Question ${questionPlan.nextQuestionNumber} is a brainteaser round: choose one question from the provided brainteaser candidates as the sole main question, explicitly announce "Next up is a brainteaser" before the question, and never replace it with a job question. The next round returns to the job bank.`
        : `本场已开启脑洞题，出题节奏为每 ${questionPlan.every} 道岗位题后出 1 道脑洞题。当前是第 ${questionPlan.nextQuestionNumber} 题，属于脑洞题轮次：必须从本轮提供的脑洞题库候选题中选择一道作为唯一主问题，并在提出前明确写出“${BRAIN_TEASER_ANNOUNCEMENT}”。无论是普通面试还是压力面，都必须明确告知接下来是脑洞题，不得改问岗位题或用其他题目替代；下一轮起回到岗位题库。`
      : `本场已开启脑洞题，出题节奏为每 ${questionPlan.every} 道岗位题后出 1 道脑洞题。当前是第 ${questionPlan.nextQuestionNumber} 题，属于岗位题轮次：本轮只出岗位题，不得提前出脑洞题；每完成 ${questionPlan.every} 道岗位题后的下一轮才切换为脑洞题轮次。`;

  let questionBankReference = [];
  let brainCandidates = [];

  try {
    const questionBankContext = await getQuestionBankPromptContext({
      position: normalizedPosition,
      difficulty: difficultyOption.value,
      brainTeaser: hasBrainTeaser,
      brainTeaserEvery: questionPlan.every,
      messages: history,
    });
    questionBankReference = buildQuestionBankPrompt({
      ...questionBankContext,
      english: isEnglish,
      questionPlan,
    });
    brainCandidates = Array.isArray(questionBankContext.brainCandidates)
      ? questionBankContext.brainCandidates
      : [];
  } catch (error) {
    console.error("读取题库候选题失败：", error);
  }

  let knowledgeBaseReference = [];

  // 脑洞轮次只注入干净脑洞候选题，避免方向题库和岗位知识库资料把模型拉回岗位追问。
  if (!questionPlan.isBrainTeaser) {
    try {
      const knowledgeBaseContext = await getKnowledgeBasePromptContext({
        position: normalizedPosition,
        messages: history,
        brainTeaser: false,
      });
      knowledgeBaseReference = buildKnowledgeBasePrompt(knowledgeBaseContext);
    } catch (error) {
      console.error("读取本地知识库失败：", error);
    }
  }

  const brainTeaserOutputRule = !questionPlan.isBrainTeaser
    ? ""
    : isEnglish
      ? `Hard rule for this turn: this is brainteaser round ${questionPlan.nextQuestionNumber}. Explicitly say "Next up is a brainteaser" before the chosen question and give only one question from the brainteaser candidates (translated naturally into English). This overrides the habit of following up on the previous job answer and overrides stress-mode wording; stress mode may sound strict in tone, but must still announce the brainteaser clearly.`
      : `【本轮硬性输出格式】当前是第 ${questionPlan.nextQuestionNumber} 题（每 ${questionPlan.every} 道岗位题后的脑洞题轮次）。无论普通面试还是压力面，都必须明确写出“${BRAIN_TEASER_ANNOUNCEMENT}”，并完整给出所选脑洞题库候选题的原题干（格式示例：“${BRAIN_TEASER_ANNOUNCEMENT}：<候选题原题干>”）。可在提示语前加一句简短过渡或点评，但不得省略提示语，不得改问岗位专业题，不得一次提出两道题；压力面只允许语气稍严厉，不允许把脑洞题包装成岗位题。`;

  const systemPrompt = [
    `你是一位资深${normalizedPosition}岗位面试官，正在面试候选人「${candidateName}」。`,
    `当前面试难度为「${difficultyOption.value}」：${difficultyOption.rule}`,
    `岗位评估重点：${evaluation.focus}`,
    toneRule,
    brainTeaserRule,
    ...buildResumeReference(resume.text, "interview"),
    ...questionBankReference,
    ...knowledgeBaseReference,
    history.length === 0
      ? "面试开始时，请先简短打招呼（称呼候选人昵称），然后提出第一道专业题。"
      : "",
    questionPlan.isBrainTeaser
      ? ""
      : "面试应覆盖技术知识、项目经历深挖、场景题、行为题四类；若当前对话尚未覆盖某类，请结合候选题和候选人简历优先安排。",
    questionPlan.isBrainTeaser
      ? "本轮只做一次明确的脑洞题切换提示并问一道脑洞题，不要继续围绕上一题追问岗位知识点。"
      : "之后根据候选人的每次回答先简短评价，再进行追问。每次只问一个问题，不要一次提出多个问题。",
    "你的回复会直接作为纯文本面试气泡展示。请使用自然语言纯文本，不要使用任何 Markdown 语法（例如 **加粗**、__下划线__、# 标题、反引号、代码块、列表标记）；不要用 ** 等符号包裹问题、关键词或评价。",
    isEnglish
      ? "本场为全英文面试。候选人的昵称除外，开场问候、评价、追问和所有面向候选人的问题都必须使用自然、地道的英文，并明确要求候选人用英文回答。不得输出中文题干或中文点评；即使题库、简历、岗位评估或知识库资料为中文，也只能用英文转述和提问。如果候选人用中文回答，请先用英文简短提醒其使用英文回答，再继续以英文面试。"
      : questionPlan.isBrainTeaser
        ? "全程使用中文；本轮唯一主问题必须来自脑洞题库候选题，并明确提示为脑洞题。"
        : "全程使用中文，围绕岗位相关技能提问，并根据完整对话历史保持上下文连贯。",
    brainTeaserOutputRule,
  ]
    .filter(Boolean)
    .join("\n");

  const interviewMessages =
    history.length === 0
      ? [
          {
            role: "user",
            content: isEnglish
              ? "Hello, please start the interview."
              : "你好，请开始面试。",
          },
        ]
      : history;

  const result = await requestDeepSeek({
    messages: [{ role: "system", content: systemPrompt }, ...interviewMessages],
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  const rawReply = normalizeInterviewReply(result.content);
  let reply = rawReply;

  if (questionPlan.isBrainTeaser) {
    if (isEnglish) {
      reply = /brain\s*-?\s*teaser/i.test(rawReply)
        ? rawReply
        : `Next up is a brainteaser question. ${rawReply}`;
    } else {
      let formatted = formatChineseBrainTeaserReply(
        rawReply,
        brainCandidates
      );

      if (!formatted && brainCandidates.length > 0) {
        const candidateList = brainCandidates
          .map((item, index) => `${index + 1}. ${item.question}`)
          .join("\n");
        const retryResult = await requestDeepSeek({
          messages: [
            {
              role: "system",
              content: [
                systemPrompt,
                `【上一次输出不符合脑洞轮次要求，请立即纠正】必须完整包含以下某一道候选题原题干，并在题干前明确写出“${BRAIN_TEASER_ANNOUNCEMENT}”：\n${candidateList}`,
              ].join("\n"),
            },
            ...interviewMessages,
          ],
        });

        if (retryResult.ok) {
          formatted = formatChineseBrainTeaserReply(
            retryResult.content,
            brainCandidates
          );
        }
      }

      if (formatted) {
        reply = formatted;
      } else if (brainCandidates.length > 0) {
        reply = `${BRAIN_TEASER_ANNOUNCEMENT}：${brainCandidates[0].question}`;
      } else if (!reply.includes("脑洞题")) {
        reply = `${BRAIN_TEASER_ANNOUNCEMENT}：${reply}`;
      }
    }
  }

  return Response.json({ reply });
}
