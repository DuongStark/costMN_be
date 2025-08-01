const mongoose = require('mongoose');
const Transaction = require('./models/Transaction');
const User = require('./models/User');
require('dotenv').config();

// Sample user data
const sampleUser = {
  username: 'demo_user',
  email: 'demo@example.com',
  password: 'Demo123!',
  fullName: 'Demo User'
};

// Sample transaction data
const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth(); // 0-based (July = 6, August = 7)
const previousMonth = currentMonth - 1; // Previous month

const sampleTransactions = [
  // Current month transactions
  {
    date: new Date(currentYear, currentMonth, 1),
    type: 'income',
    category: 'Lương',
    amount: 35000000,
    description: 'Lương tháng hiện tại',
    notes: 'Lương cơ bản hàng tháng'
  },
  {
    date: new Date(currentYear, currentMonth, 15),
    type: 'income',
    category: 'Freelance',
    amount: 8500000,
    description: 'Dự án phát triển web',
    notes: 'Website cho khách hàng ABC'
  },
  {
    date: new Date(currentYear, currentMonth, 2),
    type: 'expense',
    category: 'Ăn uống',
    amount: 450000,
    description: 'Ăn tối nhà hàng',
    notes: 'Tối hẹn hò với vợ/chồng'
  },
  {
    date: new Date(currentYear, currentMonth, 3),
    type: 'expense',
    category: 'Đi lại',
    amount: 250000,
    description: 'Xăng xe',
    notes: 'Trạm xăng Shell'
  },
  {
    date: new Date(currentYear, currentMonth, 4),
    type: 'expense',
    category: 'Mua sắm',
    amount: 1200000,
    description: 'Mua sắm hàng tuần',
    notes: 'Siêu thị - đồ dùng hàng tuần'
  },
  {
    date: new Date(currentYear, currentMonth, 5),
    type: 'expense',
    category: 'Giải trí',
    amount: 350000,
    description: 'Vé xem phim',
    notes: 'Xem phim cuối tuần với gia đình'
  },
  {
    date: new Date(currentYear, currentMonth, 6),
    type: 'expense',
    category: 'Hóa đơn',
    amount: 1850000,
    description: 'Hóa đơn điện',
    notes: 'Thanh toán điện hàng tháng'
  },
  {
    date: new Date(currentYear, currentMonth, 7),
    type: 'expense',
    category: 'Mua sắm',
    amount: 750000,
    description: 'Mua quần áo',
    notes: 'Áo khoác từ trung tâm thương mại'
  },
  {
    date: new Date(currentYear, currentMonth, 8),
    type: 'expense',
    category: 'Y tế',
    amount: 950000,
    description: 'Khám bác sĩ',
    notes: 'Khám sức khỏe định kỳ'
  },
  {
    date: new Date(currentYear, currentMonth, 10),
    type: 'expense',
    category: 'Ăn uống',
    amount: 280000,
    description: 'Ăn trưa tại quán cà phê',
    notes: 'Ăn trưa họp kinh doanh'
  },
  {
    date: new Date(currentYear, currentMonth, 12),
    type: 'expense',
    category: 'Đi lại',
    amount: 150000,
    description: 'Đi xe Uber',
    notes: 'Đi từ sân bay'
  },
  {
    date: new Date(currentYear, currentMonth, 14),
    type: 'expense',
    category: 'Giải trí',
    amount: 650000,
    description: 'Vé xem nhạc',
    notes: 'Buổi hòa nhạc rock ở trung tâm thành phố'
  },
  {
    date: new Date(currentYear, currentMonth, 16),
    type: 'expense',
    category: 'Mua sắm',
    amount: 890000,
    description: 'Mua sắm thực phẩm',
    notes: 'Rau củ quả và sữa tươi'
  },
  {
    date: new Date(currentYear, currentMonth, 18),
    type: 'expense',
    category: 'Hóa đơn',
    amount: 650000,
    description: 'Hóa đơn internet',
    notes: 'Dịch vụ internet hàng tháng'
  },
  {
    date: new Date(currentYear, currentMonth, 20),
    type: 'expense',
    category: 'Ăn uống',
    amount: 420000,
    description: 'Đặt pizza',
    notes: 'Ăn tối thứ 6'
  },
  {
    date: new Date(currentYear, currentMonth, 25),
    type: 'expense',
    category: 'Giải trí',
    amount: 720000,
    description: 'Karaoke với bạn bè',
    notes: 'Tối cuối tuần'
  },
  {
    date: new Date(currentYear, currentMonth, 28),
    type: 'expense',
    category: 'Y tế',
    amount: 450000,
    description: 'Mua thuốc',
    notes: 'Thuốc cảm cúm gia đình'
  },

  // Previous month transactions (for comparison)
  {
    date: new Date(currentYear, previousMonth, 1),
    type: 'income',
    category: 'Lương',
    amount: 32000000,
    description: 'Lương tháng trước',
    notes: 'Lương cơ bản'
  },
  {
    date: new Date(currentYear, previousMonth, 5),
    type: 'expense',
    category: 'Ăn uống',
    amount: 320000,
    description: 'Ăn tối nhà hàng',
    notes: 'Tháng trước'
  },
  {
    date: new Date(currentYear, previousMonth, 8),
    type: 'expense',
    category: 'Đi lại',
    amount: 180000,
    description: 'Xăng xe',
    notes: 'Tháng trước'
  },
  {
    date: new Date(currentYear, previousMonth, 12),
    type: 'expense',
    category: 'Mua sắm',
    amount: 950000,
    description: 'Mua sắm',
    notes: 'Tháng trước'
  },
  {
    date: new Date(currentYear, previousMonth, 15),
    type: 'expense',
    category: 'Hóa đơn',
    amount: 1600000,
    description: 'Hóa đơn điện',
    notes: 'Tháng trước'
  },
  {
    date: new Date(currentYear, previousMonth, 20),
    type: 'expense',
    category: 'Giải trí',
    amount: 400000,
    description: 'Xem phim',
    notes: 'Tháng trước'
  },
  {
    date: new Date(currentYear, previousMonth, 25),
    type: 'expense',
    category: 'Y tế',
    amount: 650000,
    description: 'Khám bác sĩ',
    notes: 'Tháng trước'
  },
];

async function seedDatabase() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/expense-tracker');
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Transaction.deleteMany({});
    console.log('🗑️ Cleared existing data');

    // Create sample user
    const user = new User(sampleUser);
    await user.save();
    console.log(`✅ Created sample user: ${user.username}`);

    // Add user ID to transactions
    const transactionsWithUser = sampleTransactions.map(transaction => ({
      ...transaction,
      user: user._id
    }));

    // Insert sample transactions
    await Transaction.insertMany(transactionsWithUser);
    console.log(`✅ Inserted ${sampleTransactions.length} sample transactions`);

    // Display summary
    const incomeCount = sampleTransactions.filter(t => t.type === 'income').length;
    const expenseCount = sampleTransactions.filter(t => t.type === 'expense').length;
    const totalIncome = sampleTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpenses = sampleTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    console.log('\n📊 Database seeded with:');
    console.log(`   • User: ${user.username} (${user.email})`);
    console.log(`   • Password: ${sampleUser.password}`);
    console.log(`   • ${incomeCount} income transactions (Total: ${(totalIncome/1000000).toFixed(1)}M VND)`);
    console.log(`   • ${expenseCount} expense transactions (Total: ${(totalExpenses/1000000).toFixed(1)}M VND)`);
    console.log(`   • Net balance: ${((totalIncome - totalExpenses)/1000000).toFixed(1)}M VND`);

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n🔑 Login credentials:');
    console.log(`   Email: ${sampleUser.email}`);
    console.log(`   Password: ${sampleUser.password}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

// Run the seed function
seedDatabase();
