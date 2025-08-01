# Expense Tracker Backend

## Setup Instructions

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Environment Configuration**
   Tạo file `.env` với các biến môi trường sau:
   ```env
   # Database Configuration
   MONGODB_URI=mongodb://localhost:27017/expense-tracker
   
   # Server Configuration
   PORT=5000
   NODE_ENV=development
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   
   # AI Configuration
   GEMINI_API_KEY=your-gemini-api-key-here
   ```

3. **Setup Gemini AI**
   - Đăng ký tài khoản tại [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Tạo API key cho Gemini
   - Thêm API key vào file `.env`

4. **Run the Server**
   ```bash
   # Development mode with auto-reload
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Seed Database**
   ```bash
   npm run seed
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Đăng ký tài khoản
- `POST /api/auth/login` - Đăng nhập
- `POST /api/auth/logout` - Đăng xuất
- `GET /api/auth/profile` - Lấy thông tin profile
- `PUT /api/auth/profile` - Cập nhật profile
- `PUT /api/auth/change-password` - Đổi mật khẩu

### Transactions
- `GET /api/transactions` - Lấy danh sách giao dịch
- `POST /api/transactions` - Tạo giao dịch mới
- `PUT /api/transactions/:id` - Cập nhật giao dịch
- `DELETE /api/transactions/:id` - Xóa giao dịch

### Statistics
- `GET /api/transactions/stats/overview` - Thống kê tổng quan
- `GET /api/transactions/stats/daily` - Thống kê theo ngày
- `GET /api/transactions/stats/category` - Thống kê theo danh mục

### AI Analysis
- `POST /api/ai/analyze-transaction` - Phân tích giao dịch bằng AI

## AI Features

### Phân tích giao dịch tự động
- **Text Analysis**: Phân tích mô tả giao dịch từ text
- **Image Analysis**: Phân tích hóa đơn từ ảnh
- **Multi-transaction**: Có thể phân tích nhiều giao dịch cùng lúc
- **Category Mapping**: Tự động map vào danh mục có sẵn
- **Confidence Score**: Đánh giá độ tin cậy của kết quả

### Cách sử dụng AI
1. Gửi POST request đến `/api/ai/analyze-transaction`
2. Include `text` (optional) và `image` (optional)
3. AI sẽ trả về danh sách giao dịch đã phân tích
4. User có thể chỉnh sửa trước khi lưu

## Database Schema

### User Model
```javascript
{
  username: String,
  email: String,
  password: String (hashed),
  fullName: String,
  avatar: String,
  isActive: Boolean,
  lastLogin: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### Transaction Model
```javascript
{
  user: ObjectId (ref: User),
  date: Date,
  type: "income" | "expense",
  category: String,
  amount: Number,
  description: String,
  notes: String,
  createdAt: Date,
  updatedAt: Date
}
```

## Error Handling

Tất cả API endpoints đều trả về response với format:
```javascript
{
  success: boolean,
  message: string,
  data?: any,
  error?: string
}
```

## Security Features

- JWT Authentication cho tất cả protected routes
- Password hashing với bcrypt
- CORS configuration
- File upload validation
- Input validation với express-validator
