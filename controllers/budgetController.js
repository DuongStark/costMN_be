const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');

// Helper function to get user ID from request
const getUserId = (req) => {
  return req.user.userId || req.user.id;
};

// Lấy budget hiện tại hoặc tạo mới
const getCurrentBudget = async (req, res) => {
  try {
    const { month, year } = req.query;
    const currentDate = new Date();
    const targetMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const targetYear = year ? parseInt(year) : currentDate.getFullYear();

    let budget = await Budget.findOne({
      userId: getUserId(req),
      month: targetMonth,
      year: targetYear
    });

    if (!budget) {
      // Tạo budget mới nếu chưa có
      budget = new Budget({
        userId: getUserId(req),
        month: targetMonth,
        year: targetYear,
        totalBudget: 0,
        jars: [],
        isCompleted: false
      });
      await budget.save();
    }

    res.json({
      success: true,
      budget
    });
  } catch (error) {
    console.error('Error getting current budget:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lấy budget hiện tại',
      error: error.message
    });
  }
};

// Tạo hoặc cập nhật budget
const createOrUpdateBudget = async (req, res) => {
  try {
    const { month, year, totalBudget, jars } = req.body;
    const targetMonth = month || new Date().getMonth() + 1;
    const targetYear = year || new Date().getFullYear();

    const userId = getUserId(req);
    
    let budget = await Budget.findOne({
      userId: userId,
      month: targetMonth,
      year: targetYear
    });

    if (budget) {
      // Cập nhật budget hiện có
      budget.totalBudget = totalBudget;
      budget.jars = jars.map(jar => ({
        ...jar,
        spent: budget.jars.find(existingJar => existingJar.category === jar.category)?.spent || 0
      }));
    } else {
      // Tạo budget mới
      budget = new Budget({
        userId: userId,
        month: targetMonth,
        year: targetYear,
        totalBudget,
        jars: jars.map(jar => ({ ...jar, spent: 0 })),
        isCompleted: false
      });
    }

    await budget.save();

    res.json({
      success: true,
      budget,
      message: 'Đã lưu budget thành công'
    });
  } catch (error) {
    console.error('Error creating/updating budget:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lưu budget',
      error: error.message
    });
  }
};

// Lấy thống kê chi tiêu theo hũ
const getBudgetStats = async (req, res) => {
  try {
    const { month, year } = req.query;
    const currentDate = new Date();
    const targetMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const targetYear = year ? parseInt(year) : currentDate.getFullYear();

    const budget = await Budget.findOne({
      userId: getUserId(req),
      month: targetMonth,
      year: targetYear
    });

    if (!budget) {
      return res.json({
        success: true,
        stats: {
          totalBudget: 0,
          totalSpent: 0,
          totalRemaining: 0,
          totalCarryOver: 0,
          jars: []
        }
      });
    }

    // Cập nhật chi tiêu real-time từ transactions
    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

    const transactions = await Transaction.find({
      user: getUserId(req),  // Changed from userId to user
      date: {
        $gte: startDate,
        $lte: endDate
      },
      type: 'expense'
    });

    // Reset spent amounts
    budget.jars.forEach(jar => {
      jar.spent = 0;
    });

    // Tính toán chi tiêu theo category
    transactions.forEach(transaction => {
      const jar = budget.jars.find(j => j.category === transaction.category);
      if (jar) {
        jar.spent += transaction.amount;
      }
    });

    // Lưu lại budget với spent amounts đã cập nhật
    await budget.save();

    // Tính toán thống kê
    const stats = {
      totalBudget: budget.totalBudget,
      totalSpent: budget.jars.reduce((sum, jar) => sum + jar.spent, 0),
      totalCarryOver: budget.jars.reduce((sum, jar) => sum + jar.carryOver, 0),
      jars: budget.jars.map(jar => ({
        ...jar.toObject(),
        remaining: jar.budgetAmount + jar.carryOver - jar.spent,
        percentage: jar.budgetAmount + jar.carryOver > 0 ? 
          (jar.spent / (jar.budgetAmount + jar.carryOver)) * 100 : 0
      }))
    };

    stats.totalRemaining = stats.totalBudget + stats.totalCarryOver - stats.totalSpent;

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting budget stats:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lấy thống kê budget',
      error: error.message
    });
  }
};

// Lấy lịch sử budget theo năm
const getBudgetHistory = async (req, res) => {
  try {
    const { year } = req.query;
    const targetYear = year ? parseInt(year) : new Date().getFullYear();

    const budgets = await Budget.find({
      userId: getUserId(req),
      year: targetYear,
      isCompleted: true
    }).sort({ month: 1 });

    res.json({
      success: true,
      budgets: budgets
    });
  } catch (error) {
    console.error('Error getting budget history:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lấy lịch sử budget',
      error: error.message
    });
  }
};

// Hoàn thành budget tháng và tạo budget tháng mới
const completeBudgetMonth = async (req, res) => {
  try {
    const { month, year } = req.body;
    const targetMonth = month || new Date().getMonth() + 1;
    const targetYear = year || new Date().getFullYear();
    const userId = getUserId(req);

    // Tìm budget bất kể trạng thái completed
    let budget = await Budget.findOne({
      userId: userId,
      month: targetMonth,
      year: targetYear
    });

    console.log('Debug completeBudgetMonth:', {
      userId,
      targetMonth,
      targetYear,
      budgetFound: !!budget,
      budgetStatus: budget?.status
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy budget cho tháng này'
      });
    }

    // Nếu đã completed, cho phép hoàn thành lại để trigger gap dialog
    if (budget.status === 'completed') {
      console.log('Budget already completed, checking for gap...');
      
      // Kiểm tra khoảng cách thời gian ngay lập tức
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();
      
      const completingDate = new Date(targetYear, targetMonth - 1);
      const todayDate = new Date(currentYear, currentMonth - 1);
      
      const monthsDiff = (todayDate.getFullYear() - completingDate.getFullYear()) * 12 + 
                        (todayDate.getMonth() - completingDate.getMonth());
      
      console.log('Months difference:', monthsDiff);
      
      if (monthsDiff > 1) {
        // Có khoảng cách, trả về gap info
        const nextMonth = targetMonth === 12 ? 1 : targetMonth + 1;
        const nextYear = targetMonth === 12 ? targetYear + 1 : targetYear;
        
        return res.json({
          success: true,
          message: 'Budget already completed',
          completedBudget: budget,
          gap: {
            monthsDiff,
            suggestion: {
              current: { month: currentMonth, year: currentYear },
              next: { month: nextMonth, year: nextYear }
            }
          }
        });
      } else {
        // Không có gap, chỉ thông báo đã completed
        return res.status(400).json({
          success: false,
          message: 'Budget đã được hoàn thành trước đó',
          completedBudget: budget
        });
      }
    }

    // Cập nhật chi tiêu cuối cùng
    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

    const transactions = await Transaction.find({
      user: userId,
      date: {
        $gte: startDate,
        $lte: endDate
      },
      type: 'expense'
    });

    // Tính toán chi tiêu final
    budget.jars.forEach(jar => {
      jar.spent = 0;
    });

    transactions.forEach(transaction => {
      const jar = budget.jars.find(j => j.category === transaction.category);
      if (jar) {
        jar.spent += transaction.amount;
      }
    });

    // Tính remaining cho từng jar
    budget.jars.forEach(jar => {
      jar.remaining = jar.budgetAmount + jar.carryOver - jar.spent;
    });

    // Đánh dấu hoàn thành
    budget.status = 'completed';
    await budget.save();

    // Kiểm tra khoảng cách thời gian
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();
    
    const completingDate = new Date(targetYear, targetMonth - 1);
    const now = new Date(currentYear, currentMonth - 1);
    const monthsDiff = (now.getFullYear() - completingDate.getFullYear()) * 12 + 
                      (now.getMonth() - completingDate.getMonth());

    if (monthsDiff > 1) {
      // Có khoảng cách lớn, trả về để frontend xử lý
      const nextMonth = targetMonth === 12 ? 1 : targetMonth + 1;
      const nextYear = targetMonth === 12 ? targetYear + 1 : targetYear;
      
      return res.json({
        success: true,
        message: 'Tháng đã được hoàn thành',
        completedBudget: budget,
        gap: {
          monthsDiff,
          suggestion: {
            current: { month: currentMonth, year: currentYear },
            next: { month: nextMonth, year: nextYear }
          }
        }
      });
    }

    // Trường hợp bình thường: tạo budget tháng tiếp theo
    const nextMonth = targetMonth === 12 ? 1 : targetMonth + 1;
    const nextYear = targetMonth === 12 ? targetYear + 1 : targetYear;

    const existingNextBudget = await Budget.findOne({
      userId: userId,
      month: nextMonth,
      year: nextYear
    });

    let nextBudget = null;
    if (!existingNextBudget) {
      nextBudget = new Budget({
        userId: userId,
        month: nextMonth,
        year: nextYear,
        totalBudget: budget.totalBudget,
        jars: budget.jars.map(jar => ({
          name: jar.name,
          category: jar.category,
          budgetAmount: jar.budgetAmount,
          spent: 0,
          carryOver: Math.max(0, jar.remaining),
          color: jar.color,
          isActive: jar.isActive
        })),
        isCompleted: false
      });

      await nextBudget.save();
    }

    res.json({
      success: true,
      message: `Đã hoàn thành tháng ${targetMonth}/${targetYear} và tạo ngân sách tháng ${nextMonth}/${nextYear}`,
      completedBudget: budget,
      nextBudget: nextBudget
    });

  } catch (error) {
    console.error('Error completing budget month:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi hoàn thành budget tháng',
      error: error.message
    });
  }
};

// Hoàn thành budget với xử lý khoảng cách thời gian
const completeWithGap = async (req, res) => {
  try {
    const { month, year, action, targetMonth, targetYear } = req.body;
    const userId = getUserId(req);

    // Tìm và hoàn thành budget cũ
    const budget = await Budget.findOne({
      userId: userId,
      month: month,
      year: year
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy budget để hoàn thành'
      });
    }

    // Cập nhật chi tiêu cuối cùng trước khi hoàn thành
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const transactions = await Transaction.find({
      user: userId,
      date: {
        $gte: startDate,
        $lte: endDate
      },
      type: 'expense'
    });

    budget.jars.forEach(jar => {
      jar.spent = 0;
    });

    transactions.forEach(transaction => {
      const jar = budget.jars.find(j => j.category === transaction.category);
      if (jar) {
        jar.spent += transaction.amount;
      }
    });

    budget.jars.forEach(jar => {
      jar.remaining = jar.budgetAmount + jar.carryOver - jar.spent;
    });

    budget.status = 'completed';
    await budget.save();

    let nextBudget = null;

    if (action === 'create_current' && targetMonth && targetYear) {
      // Tạo budget cho tháng hiện tại
      nextBudget = new Budget({
        userId: userId,
        month: targetMonth,
        year: targetYear,
        totalBudget: budget.totalBudget,
        jars: budget.jars.map(jar => ({
          name: jar.name,
          category: jar.category,
          budgetAmount: jar.budgetAmount,
          spent: 0,
          carryOver: Math.max(0, jar.remaining),
          color: jar.color,
          isActive: jar.isActive
        })),
        status: 'active'
      });
      
      await nextBudget.save();
    } else if (action === 'create_next') {
      // Tạo budget cho tháng tiếp theo theo thứ tự
      const nextM = month === 12 ? 1 : month + 1;
      const nextY = month === 12 ? year + 1 : year;
      
      nextBudget = new Budget({
        userId: userId,
        month: nextM,
        year: nextY,
        totalBudget: budget.totalBudget,
        jars: budget.jars.map(jar => ({
          name: jar.name,
          category: jar.category,
          budgetAmount: jar.budgetAmount,
          spent: 0,
          carryOver: Math.max(0, jar.remaining),
          color: jar.color,
          isActive: jar.isActive
        })),
        status: 'active'
      });
      
      await nextBudget.save();
    }
    // action === 'skip': chỉ hoàn thành, không tạo mới

    res.json({
      success: true,
      message: `Đã hoàn thành tháng ${month}/${year}`,
      completedBudget: budget,
      nextBudget: nextBudget
    });

  } catch (error) {
    console.error('Error completing budget with gap:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi hoàn thành budget',
      error: error.message
    });
  }
};

// Lấy budget thông minh (tháng gần nhất có data + các tháng chưa hoàn thành)
const getSmartBudget = async (req, res) => {
  try {
    const userId = getUserId(req);
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();

    // Tìm tất cả budget của user (chưa hoàn thành và trong 3 tháng gần đây)
    const recentBudgets = await Budget.find({
      userId: userId,
      $or: [
        { year: currentYear, month: { $gte: Math.max(1, currentMonth - 2) } },
        { year: currentYear - 1, month: { $gte: 10 } }
      ]
    }).sort({ year: -1, month: -1 });

    // Tìm budget hiện tại
    let activeBudget = await Budget.findOne({
      userId: userId,
      month: currentMonth,
      year: currentYear
    });

    // Nếu không có budget hiện tại, tìm budget gần nhất chưa hoàn thành
    if (!activeBudget) {
      activeBudget = recentBudgets.find(budget => !budget.isCompleted);
    }

    // Nếu vẫn không có, tìm budget hoàn thành gần nhất
    if (!activeBudget && recentBudgets.length > 0) {
      activeBudget = recentBudgets[0];
    }

    // Tìm các budget chưa hoàn thành (pending)
    const pendingBudgets = recentBudgets.filter(budget => 
      !budget.isCompleted && 
      (budget.year < currentYear || 
       (budget.year === currentYear && budget.month < currentMonth))
    );

    res.json({
      success: true,
      budget: activeBudget,
      pendingBudgets: pendingBudgets
    });
  } catch (error) {
    console.error('Error getting smart budget:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lấy budget thông minh',
      error: error.message
    });
  }
};

// Lấy các budget chưa hoàn thành
const getPendingBudgets = async (req, res) => {
  try {
    const userId = getUserId(req);
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();

    const pendingBudgets = await Budget.find({
      userId: userId,
      isCompleted: false,
      $or: [
        { year: { $lt: currentYear } },
        { year: currentYear, month: { $lt: currentMonth } }
      ]
    }).sort({ year: 1, month: 1 });

    res.json({
      success: true,
      budgets: pendingBudgets
    });
  } catch (error) {
    console.error('Error getting pending budgets:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi lấy budget chưa hoàn thành',
      error: error.message
    });
  }
};

module.exports = {
  getCurrentBudget,
  createOrUpdateBudget,
  getBudgetStats,
  getBudgetHistory,
  completeBudgetMonth,
  completeWithGap,
  getSmartBudget,
  getPendingBudgets
};
