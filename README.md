<div align="center">

# 📋 BriefReady

### Turn vague requests into **execution-ready** project briefs ⚡

*Transform unstructured client requirements into clear, traceable and actionable project plans using AI.*

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-Open_App-47569e?style=for-the-badge)](https://brief-ready-virid.vercel.app)
[![GitHub](https://img.shields.io/badge/Source-GitHub-181717?style=for-the-badge&logo=github)](https://github.com/Anshu033/BriefReady)

![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47a248?logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8e75b2?logo=googlegemini&logoColor=white)

[About](#-about) • [Features](#-features) • [How it works](#️-how-it-works) • [Example](#-example) • [Tech stack](#-tech-stack) • [Team](#-team)

</div>

---

## 💡 About

Client requests are often short and vague. Teams start building on guesses, and the guesses turn into rework, scope creep and missed deadlines.

**BriefReady** is a Project Brief Intelligence Platform. It separates what the client actually said from what is unclear or missing, asks the right questions, and builds a brief you can approve, version and export.

> 🎯 **Stop guessing what the client means.** Find out what needs clarifying before development begins.

## 🤔 The problem

> *“Build a modern website quickly.”*

| Status | Finding |
|---|---|
| ✅ **Confirmed** | Website development |
| 🟡 **Unclear** | “Modern”, “quickly” |
| 🔴 **Missing** | Pages, features, content, deadline |
| 🔵 **Ask next** | What is the expected launch date? |

## ✨ Features

### 🔗 Evidence-linked requirements
No quote from the client, no “Confirmed”. Code checks every quote.

### 📈 Scope creep predictor
Flags open-ended work and lists the signals behind each score.

### 🌿 Change impact analyzer
See what a changed requirement may affect before you agree to it.

### 💬 Client questions
Critical, important and optional questions, each with why it matters.

### 🎯 Readiness score
A fixed, visible formula from **0 to 100**.

### ☑️ Acceptance criteria
Testable suggestions that stay suggestions until you approve them.

### 🛡️ Quality auditor
Catches unsupported claims, duplicates and contradictions.

### 🕓 Version history
Compare and restore without overwriting anything.

## ⚙️ How it works

```mermaid
flowchart LR
    A[📝 Paste the request] --> B[🔍 Sort what is known]
    B --> C[❓ Ask the right questions]
    C -->|Answers become evidence| B
    C --> D[✅ Approve the brief]
    D --> E[📄 Export PDF]
```

| Step | What happens |
|:---:|---|
| **1** | **Paste the request** in the client’s own words |
| **2** | **Sort what is known:** confirmed with evidence, unclear, or missing |
| **3** | **Ask the right questions:** answers become evidence and raise readiness |
| **4** | **Approve the brief:** edit, version and export it as PDF |

## 🧪 Example

**Request:** *“Users should be able to register. Add advanced user management.”*

| Result | Detail |
|---|---|
| ✅ **Confirmed** | Users should be able to register. |
| 🚨 **Scope creep risk** | “Advanced user management” leaves roles, permissions, sign-in method and admin controls undefined. |
| 🔵 **Ask next** | Which user roles exist, and what may each one do? |

## 🆚 Why not just ask a chatbot?

| General AI chat | BriefReady |
|---|---|
| Proof depends on your prompt | Every “Confirmed” item is checked against the client’s words |
| Gaps can get filled with assumptions | Gaps are marked **Missing** and turned into questions |
| No fixed readiness score | Visible 0–100 readiness formula |
| Changes live in a long chat thread | Version history you can compare and restore |

## 🧰 Tech stack

| Layer | Tools |
|---|---|
| 🎨 **Frontend** | React, TypeScript, React Flow |
| 🖥️ **Backend** | Node.js, Express |
| 🗄️ **Database** | MongoDB |
| 🤖 **AI** | Google Gemini, LangGraph.js |
| 🧩 **Validation & export** | Zod, PDFKit |

## 👥 Team

| **Anshu Raj** | **Gagan Singh Thakur** | **Ashish Anand** |
|:---:|:---:|:---:|

---

<div align="center">

### ⭐ Project pasand aaye to star zaroor dein!

**[Try BriefReady →](https://brief-ready-virid.vercel.app)**

</div>
