/*
|----------------------------------------------------
| global utility functions
|----------------------------------------------------
*/

import Atob from "atob";

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

dayjs.extend(utc);
dayjs.extend(timezone);
// ✅ Set default timezone correctly
dayjs.tz.setDefault("Europe/London");

/**
 * Check if the current time is within today's business hours.
 * @param timetableString - string like "17:00 pm - 22:00 pm"
 * @returns { isBusiness: boolean }
 */
export function checkIsBusinessNow(timetableString: string): { isBusiness: boolean } {
  const now = dayjs().add(1, "hour");
  const currentTimeInMinutes = now.hour() * 60 + now.minute();

  const parseTimeToMinutes = (timeStr: string): number => {
    timeStr = timeStr.trim().toLowerCase().replace(/\s+/g, "");
    const hasPm = timeStr.includes("pm");
    const hasAm = timeStr.includes("am");
    timeStr = timeStr.replace(/am|pm/, "").trim();

    let [hour, minute] = timeStr.split(":").map(Number);
    if (hasPm && hour < 12) hour += 12;
    if (hasAm && hour === 12) hour = 0;

    return hour * 60 + minute;
  };

  const [openStr, closeStr] = timetableString.split("-").map((s) => s.trim());
  let openTime = parseTimeToMinutes(openStr);
  let closeTime = parseTimeToMinutes(closeStr);

  if (closeTime <= openTime) closeTime += 24 * 60;

  const isBusiness =
      currentTimeInMinutes >= openTime && currentTimeInMinutes <= closeTime;

  return { isBusiness };
}


export const dayOfTheWeek = (day: number) => {
  let today;
  switch (day) {
    case 0:
      today = "Sunday";
      break;
    case 1:
      today = "Monday";
      break;
    case 2:
      today = "Tuesday";
      break;
    case 3:
      today = "Wednesday";
      break;
    case 4:
      today = "Thursday";
      break;
    case 5:
      today = "Friday";
      break;

    default:
      today = "Saturday";
  }
  return today;
};

export const formatString = (value: string) => {
  return value.split("-").join(" ").split("_").join(" ");
};

export const groupBy = (array: [], key: string) => {
  return array.reduce((hash, obj) => {
    if (obj[key] === undefined) return hash;
    return Object.assign(hash, {
      [obj[key]]: (hash[obj[key]] || []).concat(obj),
    });
  }, {});
};

export const currentUser = (token: string) => {
  let user;
  let payload = token.split(".")[1];
  payload = Atob(payload);
  payload = JSON.parse(payload);

  switch (payload.jwtPayload.roles) {
    case 3:
      user = {
        userId: payload.jwtPayload.userId,
        email: payload.jwtPayload.email,
        name: payload.jwtPayload.name,
        roles: payload.jwtPayload.roles,
        token,
      };
      break;
    default:
      user = {
        userId: payload.jwtPayload.userId,
        alias: payload.jwtPayload.alias,
        name: payload.jwtPayload.name,
        address: payload.jwtPayload.address,
        roles: payload.jwtPayload.roles,
        takeawayId: payload.jwtPayload.takeawayId,
        takeaway: payload.jwtPayload.takeaway,
        token,
      };
      break;
  }
  return user;
};

export const transformData = (data) => {
  return data
    .filter((item) => item.type === "section") // Get sections
    .map((section, index: number) => ({
      title: section.name.replace(/[-_]/g, " "),
      id: section.id,
      description: section.description,
      index: index,
      data: data.filter(
        (item) =>
          item.type === "item" &&
          item.parent_item_id === section.parent_item_id,
      ),
    }));
};


export const military = () => {
  return {
    "12:00 AM": "00:00",
    "1:00 AM": "01:00",
    "2:00 AM": "02:00",
    "3:00 AM": "03:00",
    "4:00 AM": "04:00",
    "5:00 AM": "05:00",
    "6:00 AM": "06:00",
    "7:00 AM": "07:00",
    "8:00 AM": "08:00",
    "9:00 AM": "09:00",
    "10:00 AM": "10:00",
    "11:00 AM": "11:00",
    "12:00 PM": "12:00",
    "1:00 PM": "13:00",
    "2:00 PM": "14:00",
    "3:00 PM": "15:00",
    "4:00 PM": "16:00",
    "5:00 PM": "17:00",
    "6:00 PM": "18:00",
    "7:00 PM": "19:00",
    "8:00 PM": "20:00",
    "9:00 PM": "21:00",
    "10:00 PM": "22:00",
    "11:00 PM": "23:00",
    "12:00 midnight": "24:00",
  };
};


// --- text wrapping helpers (monospace, column-based) ---

/** split a too-long token so it can wrap (e.g. "lamb\\extra") */
const splitLongToken = (token: string, maxCols: number): string[] => {
  const parts: string[] = [];
  let i = 0;
  while (i < token.length) {
    parts.push(token.slice(i, i + maxCols));
    i += maxCols;
  }
  return parts;
}

/** wrap a string into lines of <= maxCols, splitting on whitespace or \ / _ when needed */
export const wrapCols = (input: string, maxCols: number): string[] => {
  const lines: string[] = [];
  let cur = "";

  // Normalize: turn hard newlines into spaces so we can re-wrap
  const text = String(input).replace(/\r\n?/g, "\n").replace(/\n+/g, " ");

  // Split on whitespace first; if a “word” is still too long, break it
  const rough = text.split(/\s+/).filter(Boolean);

  const words: string[] = [];
  for (const w of rough) {
    if (w.length <= maxCols) {
      words.push(w);
      continue;
    }
    // Try further splits on separators like / or \ or |
    const splitOnSep = w.split(/([\\/|])/g).filter(Boolean);
    if (splitOnSep.some(part => part.length > maxCols)) {
      // still too long: hard-slice tokens
      for (const part of splitOnSep) {
        if (part.length <= maxCols) words.push(part);
        else words.push(...splitLongToken(part, maxCols));
      }
    } else {
      words.push(...splitOnSep);
    }
  }

  for (const w of words) {
    if (!cur.length) {
      cur = w;
      continue;
    }
    if (cur.length + 1 + w.length <= maxCols) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

