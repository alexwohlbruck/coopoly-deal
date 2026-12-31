import type { Card, ClientGameState } from "../types/game";
import { CardType, isSetComplete } from "../types/game";
import type { Translations } from "../i18n";
import { en } from "../i18n/en";

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

type ValidationKey = keyof NonNullable<Translations["validation"]>;

interface KeyedResult {
  valid: boolean;
  reasonKey?: ValidationKey;
}

function socialistReason(reason: string, useSocialistTheme: boolean): string {
  if (!useSocialistTheme) return reason;
  return reason
    .replace(/\bPlayer not found\b/g, "Comrade not found")
    .replace(/\bsteal\b/g, "expropriate")
    .replace(/\bstealable\b/g, "expropriatable")
    .replace(/\bDouble the Rent\b/g, "Double the Levy")
    .replace(/\brent card\b/g, "levy card");
}

export function canPlayDealBreaker(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const opponents = gameState.players.filter((p) => p.id !== playerId);
  const hasCompleteSet = opponents.some((p) =>
    p.properties.some((set) => isSetComplete(set)),
  );

  if (!hasCompleteSet) {
    return {
      valid: false,
      reasonKey: "dealBreakerNoTarget",
    };
  }

  return { valid: true };
}

export function canPlaySlyDeal(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const opponents = gameState.players.filter((p) => p.id !== playerId);
  const hasStealableProperty = opponents.some((p) =>
    p.properties.some((set) => !isSetComplete(set) && set.cards.length > 0),
  );

  if (!hasStealableProperty) {
    return {
      valid: false,
      reasonKey: "slyDealNoTarget",
    };
  }

  return { valid: true };
}

export function canPlayForceDeal(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) {
    return { valid: false, reasonKey: "playerNotFound" };
  }

  const hasSwappableProperty = player.properties.some(
    (set) => !isSetComplete(set) && set.cards.length > 0,
  );

  if (!hasSwappableProperty) {
    return {
      valid: false,
      reasonKey: "forceDealNoOwnCard",
    };
  }

  const opponents = gameState.players.filter((p) => p.id !== playerId);
  const opponentHasSwappable = opponents.some((p) =>
    p.properties.some((set) => !isSetComplete(set) && set.cards.length > 0),
  );

  if (!opponentHasSwappable) {
    return {
      valid: false,
      reasonKey: "forceDealNoTarget",
    };
  }

  return { valid: true };
}

export function canPlayRent(
  gameState: ClientGameState,
  playerId: string,
  card: Card,
): KeyedResult {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) {
    return { valid: false, reasonKey: "playerNotFound" };
  }

  if (card.type === CardType.RentWild) {
    const hasAnyProperty = player.properties.some((set) => set.cards.length > 0);
    if (!hasAnyProperty) {
      return {
        valid: false,
        reasonKey: "rentNoProperties",
      };
    }
    return { valid: true };
  }

  // Check if player has at least one property of a valid color
  const validColors = card.colors || [];
  const hasValidProperty = player.properties.some((set) =>
    validColors.includes(set.color),
  );

  if (!hasValidProperty) {
    return {
      valid: false,
      reasonKey: "rentNoColor",
    };
  }

  return { valid: true };
}

export function canPlayHouse(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) {
    return { valid: false, reasonKey: "playerNotFound" };
  }

  const hasCompleteSet = player.properties.some(
    (set) =>
      isSetComplete(set) &&
      !set.house &&
      set.color !== "railroad" &&
      set.color !== "utility",
  );

  if (!hasCompleteSet) {
    return {
      valid: false,
      reasonKey: "houseNeedCompleteSet",
    };
  }

  return { valid: true };
}

export function canPlayHotel(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) {
    return { valid: false, reasonKey: "playerNotFound" };
  }

  const requireHouse = gameState.settings.requireHouseBeforeHotel;

  const hasEligibleSet = player.properties.some(
    (set) =>
      isSetComplete(set) &&
      !set.hotel &&
      set.color !== "railroad" &&
      set.color !== "utility" &&
      (!requireHouse || set.house),
  );

  if (!hasEligibleSet) {
    return {
      valid: false,
      reasonKey: requireHouse ? "hotelNeedHouse" : "hotelNeedCompleteSet",
    };
  }

  return { valid: true };
}

export function canPlayDoubleTheRent(
  gameState: ClientGameState,
  playerId: string,
): KeyedResult {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player || !player.hand) {
    return { valid: false, reasonKey: "playerNotFound" };
  }

  if (gameState.turn && gameState.turn.cardsPlayed >= 2) {
    return {
      valid: false,
      reasonKey: "doubleRentNeedMoves",
    };
  }

  const hasPlayableRentCard = player.hand.some(
    (card) =>
      (card.type === CardType.RentDual || card.type === CardType.RentWild) &&
      canPlayRent(gameState, playerId, card).valid,
  );

  if (!hasPlayableRentCard) {
    return {
      valid: false,
      reasonKey: "doubleRentNeedRentCard",
    };
  }

  return { valid: true };
}

export function validateActionCard(
  card: Card,
  gameState: ClientGameState,
  playerId: string,
  t: Translations,
  useSocialistTheme = false,
): ValidationResult {
  let result: KeyedResult;
  switch (card.type) {
    case CardType.DealBreaker:
      result = canPlayDealBreaker(gameState, playerId);
      break;
    case CardType.SlyDeal:
      result = canPlaySlyDeal(gameState, playerId);
      break;
    case CardType.ForceDeal:
      result = canPlayForceDeal(gameState, playerId);
      break;
    case CardType.RentDual:
    case CardType.RentWild:
      result = canPlayRent(gameState, playerId, card);
      break;
    case CardType.House:
      result = canPlayHouse(gameState, playerId);
      break;
    case CardType.Hotel:
      result = canPlayHotel(gameState, playerId);
      break;
    case CardType.DoubleTheRent:
      result = canPlayDoubleTheRent(gameState, playerId);
      break;
    default:
      return { valid: true };
  }
  if (!result.valid && result.reasonKey) {
    const reason =
      t.validation?.[result.reasonKey] ?? en.validation[result.reasonKey];
    return {
      valid: false,
      reason: socialistReason(reason, useSocialistTheme),
    };
  }
  return result;
}
