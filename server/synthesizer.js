const { AUTOMATOR_MAP } = require('./dispatcher');

/**
 * Build the synthesis meta-prompt.
 * Giữ nguyên format do AI tổng hợp trả về.
 */
function buildSynthesisPrompt(originalPrompt, responses) {
  let prompt = `Tôi đã hỏi cùng một câu hỏi cho ${responses.length} mô hình AI khác nhau. Dưới đây là các câu trả lời của chúng.

Hãy tạo MỘT câu trả lời tối ưu duy nhất bằng cách:
1. So sánh thông tin từ tất cả các câu trả lời
2. Kết hợp những điểm hay nhất từ mỗi mô hình
3. Giải quyết mâu thuẫn (chọn thông tin chính xác nhất)
4. Loại bỏ trùng lặp

Trả lời bằng CÙNG NGÔN NGỮ với câu hỏi gốc.
KHÔNG đề cập rằng bạn đang tổng hợp từ nhiều mô hình.

---

Câu hỏi gốc: ${originalPrompt}

---

`;

  for (const response of responses) {
    prompt += `Câu trả lời từ ${response.model}:\n`;
    prompt += response.text;
    prompt += '\n\n---\n\n';
  }

  prompt += `Câu trả lời tổng hợp:\n`;

  return prompt;
}

/**
 * Synthesize all responses using a central AI model.
 */
async function synthesize(browserManager, originalPrompt, responses, synthesizerName) {
  console.log(`\n🏆 Synthesizing with ${synthesizerName}...`);

  const AutomatorClass = AUTOMATOR_MAP[synthesizerName];
  if (!AutomatorClass) {
    throw new Error(`Unknown synthesizer: ${synthesizerName}`);
  }

  const page = await browserManager.getPage(`${synthesizerName}-synth`);
  const automator = new AutomatorClass(page);

  const synthesisPrompt = buildSynthesisPrompt(originalPrompt, responses);
  const result = await automator.query(synthesisPrompt);

  return {
    ...result,
    model: `Synthesized by ${result.model}`,
    isSynthesis: true,
  };
}

module.exports = { synthesize, buildSynthesisPrompt };
