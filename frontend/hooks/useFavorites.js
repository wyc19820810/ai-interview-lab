import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MAX_FAVORITE_QUESTION_LENGTH,
  cleanFavoriteQuestion,
} from "../../shared/favorite-utils";
import {
  addFavorite,
  deleteFavorite,
  getFavorites,
} from "../lib/favorite-api";

export function useFavorites() {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingKeys, setPendingKeys] = useState({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    getFavorites()
      .then((items) => {
        if (active) {
          setFavorites(items);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.message || "读取收藏题失败，请稍后再试。"
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const favoriteByQuestion = useMemo(() => {
    const map = new Map();
    favorites.forEach((item) => {
      map.set(cleanFavoriteQuestion(item.question), item);
    });
    return map;
  }, [favorites]);

  const isFavorite = useCallback(
    (question) => favoriteByQuestion.has(cleanFavoriteQuestion(question)),
    [favoriteByQuestion]
  );

  const isPending = useCallback(
    (question) => Boolean(pendingKeys[cleanFavoriteQuestion(question)]),
    [pendingKeys]
  );

  const toggleFavorite = useCallback(
    async (question, meta = {}) => {
      const normalized = cleanFavoriteQuestion(question);

      if (!normalized) {
        setError("收藏的题目不能为空。");
        return null;
      }

      if (normalized.length > MAX_FAVORITE_QUESTION_LENGTH) {
        setError("收藏的题目内容过长。");
        return null;
      }

      if (pendingKeys[normalized]) {
        return null;
      }

      setPendingKeys((current) => ({ ...current, [normalized]: true }));
      setError("");

      try {
        const existing = favoriteByQuestion.get(normalized);

        if (existing) {
          await deleteFavorite(existing.id);
          setFavorites((current) =>
            current.filter((item) => item.id !== existing.id)
          );
          return null;
        }

        const created = await addFavorite({
          question: normalized,
          position: meta.position || "",
          interviewId: meta.interviewId || "",
          messageIndex: meta.messageIndex,
          answer: meta.answer || "",
          scoring: meta.scoring || "",
          answerSource: meta.answerSource || "",
          answerBankLabel: meta.answerBankLabel || "",
          answerCategory: meta.answerCategory || "",
          answerDifficulty: meta.answerDifficulty || "",
        });

        if (created) {
          setFavorites((current) => {
            if (current.some((item) => item.id === created.id)) {
              return current;
            }

            return [created, ...current];
          });
        }

        return created;
      } catch (requestError) {
        setError(
          requestError.message || "操作收藏题失败，请稍后再试。"
        );
        return null;
      } finally {
        setPendingKeys((current) => {
          const next = { ...current };
          delete next[normalized];
          return next;
        });
      }
    },
    [favoriteByQuestion, pendingKeys]
  );

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  return {
    favorites,
    loading,
    error,
    isFavorite,
    isPending,
    toggleFavorite,
    reload,
  };
}
