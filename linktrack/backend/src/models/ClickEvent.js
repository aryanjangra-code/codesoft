const mongoose = require('mongoose');

const clickEventSchema = new mongoose.Schema(
  {
    shortUrlId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ShortUrl',
      required: true,
      index: true,
    },
    clickedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

clickEventSchema.index({ shortUrlId: 1, clickedAt: -1 });

module.exports = mongoose.model('ClickEvent', clickEventSchema);
