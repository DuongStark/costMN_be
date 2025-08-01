const multer = require('multer');
const path = require('path');
const fetch = require('node-fetch');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Chỉ chấp nhận file ảnh!'));
    }
  }
});

// Available categories
const CATEGORIES = [
  'Ăn uống',
  'Đi lại',
  'Giải trí',
  'Hóa đơn',
  'Mua sắm',
  'Y tế',
  'Giáo dục',
  'Lương',
  'Freelance',
  'Đầu tư',
  'Khác'
];

// Analyze transaction with AI
const analyzeTransaction = async (req, res) => {
  try {
    const { text } = req.body;
    const imageFile = req.file;
    
    if (!text && !imageFile) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp text hoặc ảnh để phân tích'
      });
    }

    // Prepare prompt for Gemini
    const prompt = `
    Phân tích thông tin giao dịch từ text hoặc ảnh và trả về danh sách giao dịch theo định dạng JSON.
    
    Yêu cầu:
    1. Về NGÀY GIAO DỊCH: 
       - CHỈ trích xuất ngày nếu có ĐỊNH DẠNG NGÀY RÕ RÀNG như: 
         * "15/08/2025", "2025-08-15", "15-08-2025"
         * "15 tháng 8", "ngày 15/8", "ngày 15 tháng 8"  
         * "ngày 3 tháng 7", "ngày 3/7", "3/7", "3-7"
         * "15/8/2025", "15.8.2025", "15 Aug 2025"
         * "hôm nay", "hôm qua", "hôm kia" (chỉ khi được nói rõ ràng)
       - KHÔNG ghép các con số ngẫu nhiên thành ngày (ví dụ: "2h", "30k", "5%" KHÔNG phải là ngày)
       - Nếu KHÔNG có định dạng ngày cụ thể thì TUYỆT ĐỐI KHÔNG trả về trường "date"
    2. Xác định loại giao dịch: 'income' (thu) hoặc 'expense' (chi)
    3. Phân loại vào một trong các danh mục sau: ${CATEGORIES.join(', ')}
    4. Trích xuất số tiền (chỉ lấy số, không có ký tự đặc biệt)
    5. Tạo mô tả ngắn gọn
    6. Đánh giá độ tin cậy từ 0-100%
    
    Trả về JSON array với format:
    [
      {
        "date": "YYYY-MM-DD (CHỈ KHI CÓ ĐỊNH DẠNG NGÀY RÕ RÀNG)",
        "type": "income|expense",
        "category": "tên danh mục",
        "amount": số,
        "description": "mô tả",
        "notes": "ghi chú (optional)",
        "confidence": số từ 0-100
      }
    ]
    
    LƯU Ý QUAN TRỌNG VỀ NGÀY: 
    - "2h", "30k", "10k", "5%" là GIỜ, TIỀN, PHẦN TRĂM - KHÔNG PHẢI NGÀY
    - "ngày 3/7", "3 tháng 7", "3/7" là NGÀY HỢP LỆ - chuyển thành YYYY-MM-DD
    - Nếu không có năm thì mặc định là năm hiện tại (2025)
    - Nếu không chắc chắn 100% về ngày thì BỎ QUA trường "date"
    - Ưu tiên độ chính xác tuyệt đối
    
    Text cần phân tích: ${text || 'Không có text'}
    ${imageFile ? 'Có ảnh đính kèm' : 'Không có ảnh'}
    
    Chỉ trả về JSON, không có text khác.
    `;

    // Prepare image data if available
    let imageData = null;
    if (imageFile) {
      imageData = {
        inlineData: {
          data: imageFile.buffer.toString('base64'),
          mimeType: imageFile.mimetype
        }
      };
    }

    // Call Gemini API using REST
    const apiKey = process.env.GEMINI_API_KEY;
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
    
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt
            }
          ]
        }
      ]
    };

    // Add image if available
    if (imageData) {
      requestBody.contents[0].parts.push({
        inlineData: {
          data: imageData.inlineData.data,
          mimeType: imageData.inlineData.mimeType
        }
      });
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    
    // Validate API response structure
    if (!result.candidates || !result.candidates[0] || !result.candidates[0].content || !result.candidates[0].content.parts || !result.candidates[0].content.parts[0]) {
      throw new Error('Invalid response structure from Gemini API');
    }
    
    const aiResponse = result.candidates[0].content.parts[0].text;
    
    // Log AI response for debugging
    console.log('AI Raw Response:', aiResponse);
    
    // Parse JSON response with better error handling
    let transactions;
    try {
      // Clean up the response text
      let cleanResponse = aiResponse.trim();
      
      // Remove markdown code blocks if present
      cleanResponse = cleanResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '');
      
      // Extract JSON array from response (handle various formats)
      const jsonArrayMatch = cleanResponse.match(/\[[\s\S]*\]/);
      if (jsonArrayMatch) {
        transactions = JSON.parse(jsonArrayMatch[0]);
      } else {
        // Try to parse the entire response as JSON
        transactions = JSON.parse(cleanResponse);
      }
      
      // Ensure transactions is an array
      if (!Array.isArray(transactions)) {
        throw new Error('AI response is not an array');
      }
      
      console.log('Parsed transactions:', transactions);
      
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      console.error('Raw AI response was:', aiResponse);
      return res.status(500).json({
        success: false,
        message: 'AI trả về dữ liệu không hợp lệ. Vui lòng thử lại.',
        debug: {
          error: parseError.message,
          rawResponse: aiResponse.substring(0, 500) // First 500 chars for debugging
        }
      });
    }
    
    // Validate each transaction and clean data
    const validatedTransactions = transactions
      .filter(t => t && typeof t === 'object') // Remove null/invalid transactions
      .map((t, index) => {
        try {
          // Validate and clean date
          let cleanDate = null;
          if (t.date && typeof t.date === 'string') {
            const dateStr = t.date.trim();
            // Basic date format validation
            if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
              const testDate = new Date(dateStr);
              if (!isNaN(testDate.getTime()) && testDate.getFullYear() >= 2020 && testDate.getFullYear() <= 2030) {
                cleanDate = dateStr;
              }
            }
          }
          
          // Validate and clean amount
          let cleanAmount = 0;
          if (typeof t.amount === 'number' && !isNaN(t.amount) && t.amount >= 0) {
            cleanAmount = Math.round(t.amount);
          } else if (typeof t.amount === 'string') {
            const numAmount = parseFloat(t.amount.replace(/[^\d.]/g, ''));
            if (!isNaN(numAmount) && numAmount >= 0) {
              cleanAmount = Math.round(numAmount);
            }
          }
          
          // Validate type
          const cleanType = ['income', 'expense'].includes(t.type) ? t.type : 'expense';
          
          // Validate category
          const cleanCategory = CATEGORIES.includes(t.category) ? t.category : 'Khác';
          
          // Clean description
          const cleanDescription = (t.description && typeof t.description === 'string') 
            ? t.description.trim().substring(0, 200) 
            : 'Giao dịch được phân tích bởi AI';
          
          // Clean notes
          const cleanNotes = (t.notes && typeof t.notes === 'string') 
            ? t.notes.trim().substring(0, 500) 
            : '';
          
          // Clean confidence
          let cleanConfidence = 50;
          if (typeof t.confidence === 'number' && !isNaN(t.confidence)) {
            cleanConfidence = Math.min(Math.max(Math.round(t.confidence), 0), 100);
          }
          
          return {
            date: cleanDate,
            type: cleanType,
            category: cleanCategory,
            amount: cleanAmount,
            description: cleanDescription,
            notes: cleanNotes,
            confidence: cleanConfidence
          };
          
        } catch (itemError) {
          console.error(`Error processing transaction ${index}:`, itemError);
          return null;
        }
      })
      .filter(t => t !== null && t.amount > 0); // Remove invalid transactions and zero amounts
    
    // Check if we have any valid transactions
    if (validatedTransactions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không thể trích xuất giao dịch hợp lệ từ dữ liệu đầu vào. Vui lòng kiểm tra lại nội dung.'
      });
    }
    
    console.log('Final validated transactions:', validatedTransactions);

    res.json({
      success: true,
      transactions: validatedTransactions
    });

  } catch (error) {
    console.error('AI Analysis Error:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi xảy ra khi phân tích dữ liệu',
      error: error.message
    });
  }
};

module.exports = {
  analyzeTransaction,
  upload
}; 