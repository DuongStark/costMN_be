const mongoose = require('mongoose');

const budgetJarSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['Ăn uống', 'Đi lại', 'Giải trí', 'Hóa đơn', 'Mua sắm', 'Y tế', 'Giáo dục', 'Khác']
  },
  budgetAmount: {
    type: Number,
    required: true,
    min: 0
  },
  spent: {
    type: Number,
    default: 0,
    min: 0
  },
  carryOver: {
    type: Number,
    default: 0,
    min: 0
  },
  color: {
    type: String,
    default: '#3B82F6'
  },
  isActive: {
    type: Boolean,
    default: true
  }
});

const budgetSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  month: {
    type: Number,
    required: true,
    min: 1,
    max: 12
  },
  year: {
    type: Number,
    required: true,
    min: 2020
  },
  totalBudget: {
    type: Number,
    required: true,
    min: 0
  },
  jars: [budgetJarSchema],
  status: {
    type: String,
    enum: ['active', 'completed', 'archived'],
    default: 'active'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Index để tránh duplicate budget cho cùng user, month, year
budgetSchema.index({ userId: 1, month: 1, year: 1 }, { unique: true });

// Middleware để update updatedAt
budgetSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Virtual để tính tổng số tiền đã chi
budgetSchema.virtual('totalSpent').get(function() {
  return this.jars.reduce((total, jar) => total + jar.spent, 0);
});

// Virtual để tính tổng số tiền còn lại
budgetSchema.virtual('totalRemaining').get(function() {
  return this.jars.reduce((total, jar) => total + (jar.budgetAmount + jar.carryOver - jar.spent), 0);
});

// Virtual để compatibility với frontend (isCompleted)
budgetSchema.virtual('isCompleted').get(function() {
  return this.status === 'completed';
});

budgetSchema.virtual('isCompleted').set(function(value) {
  this.status = value ? 'completed' : 'active';
});

// Đảm bảo virtual fields được include khi toJSON
budgetSchema.set('toJSON', { virtuals: true });
budgetSchema.set('toObject', { virtuals: true });

// Method để cập nhật chi tiêu từ transaction
budgetSchema.methods.updateSpentFromTransaction = function(category, amount, isIncome = false) {
  const jar = this.jars.find(j => j.category === category && j.isActive);
  if (jar && !isIncome) {
    jar.spent += amount;
  }
  return this.save();
};

// Method để carry over số tiền dư từ tháng trước
budgetSchema.methods.carryOverFromPreviousMonth = async function(previousBudget) {
  if (previousBudget) {
    this.jars.forEach(jar => {
      const prevJar = previousBudget.jars.find(pj => pj.category === jar.category);
      if (prevJar) {
        const remaining = prevJar.budgetAmount + prevJar.carryOver - prevJar.spent;
        jar.carryOver = Math.max(0, remaining);
      }
    });
  }
  return this.save();
};

// Method để reset budget cho tháng mới
budgetSchema.methods.resetForNewMonth = function() {
  this.jars.forEach(jar => {
    jar.spent = 0;
    // carryOver giữ nguyên từ tháng trước
  });
  return this.save();
};

module.exports = mongoose.model('Budget', budgetSchema);
