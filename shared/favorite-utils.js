export const MAX_FAVORITE_QUESTION_LENGTH = 4000;

export function normalizeFavoriteQuestion(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
