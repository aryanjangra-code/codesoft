const ClickEvent = require('../models/ClickEvent');

function utcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

async function getAnalytics(shortUrl, days, now = new Date()) {
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(todayStart);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const end = new Date(todayStart);
  end.setUTCDate(end.getUTCDate() + 1);

  const groupedClicks = await ClickEvent.aggregate([
    {
      $match: {
        shortUrlId: shortUrl._id,
        clickedAt: { $gte: start, $lt: end },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$clickedAt',
            timezone: 'UTC',
          },
        },
        clicks: { $sum: 1 },
      },
    },
  ]);

  const countsByDate = new Map(groupedClicks.map((entry) => [entry._id, entry.clicks]));
  const clicksByDay = [];

  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + offset);
    const key = utcDateKey(date);
    clicksByDay.push({ date: key, clicks: countsByDate.get(key) || 0 });
  }

  return {
    totalClicks: clicksByDay.reduce((total, day) => total + day.clicks, 0),
    lastClickedAt: shortUrl.lastClickedAt,
    clicksByDay,
    createdAt: shortUrl.createdAt,
  };
}

module.exports = { getAnalytics };
