const multer = require('multer');

// Sử dụng MemoryStorage để đọc file thẳng từ RAM, xử lý xong là biến mất
const storage = multer.memoryStorage();

// Chỉ cho phép upload file Excel
const fileFilter = (req, file, cb) => {
    if (
        file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
        file.mimetype === 'application/vnd.ms-excel'
    ) {
        cb(null, true);
    } else {
        cb(new Error('Chỉ chấp nhận định dạng file Excel (.xlsx, .xls)'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // Giới hạn file 5MB
});

module.exports = upload;