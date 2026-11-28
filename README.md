# WhatsApp Clone

A full-stack real-time messaging application inspired by WhatsApp, built using modern web technologies. The project aims to provide a simple and user-friendly platform for communication.

## 🚀 Tech Stack

### Frontend
- Next.js
- React.js
- JavaScript
- HTML5
- CSS3

### Backend
- Node.js
- Express.js
- MongoDB

## ✨ Features

- User-friendly messaging interface
- User registration and login
- Real-time messaging (if implemented)
- Chat management
- Responsive design
- MongoDB database integration
- REST API integration

## 📁 Project Structure

```text
WhatsApp-Clone/
│
├── frontend/
│   ├── app/
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── server.js
│   └── package.json
│
├── .gitignore
└── README.md
```

*Update the folder structure above to match your actual project.*

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/sanket2407kadam/WhatsApp-Clone.git
```

### 2. Navigate to the Project

```bash
cd WhatsApp-Clone
```

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Install Backend Dependencies

```bash
cd ../backend
npm install
```

### 5. Configure Environment Variables

Create a `.env` file inside the backend folder.

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Add any other variables required by your application.

### 6. Run the Backend

```bash
cd backend
npm run dev
```

### 7. Run the Frontend

Open another terminal:

```bash
cd frontend
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

## 🔐 Security

- Keep environment variables private.
- Never upload `.env` files.
- Do not expose database credentials or secret keys.
- Use `.gitignore` to exclude sensitive files.

## 🎯 Project Objective

The objective of this project is to develop a full-stack messaging application while learning frontend development, backend API development, database integration, and real-time communication.

## 👨‍💻 Author

**Sanket Kadam**

- GitHub: [@sanket2407kadam](https://github.com/sanket2407kadam)
- LinkedIn: [Sanket Kadam](https://www.linkedin.com/in/sanket-kadam2004)

---

⭐ If you like this project, consider giving it a star!
