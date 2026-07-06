const express=require("express")
const accountController=require("../controllers/account.controller")
const  authMiddleware  = require("../middleware/auth.middleware")
const router=express.Router()

/**
 * - POST /api/accounts/
 * - create a new account
 * - Protected Route
 */
router.post("/",authMiddleware.authMiddleware,accountController.createAccountController)

/**
 * - GET/api/accounts
 * - get all accounts of the logged-in user
 * - Protected Route
 */
router.get("/",authMiddleware.authMiddleware,accountController.getUserAccountController)

/**
 * - GET/api/accounts/balance/:accountId
 * - Protected Route
 */

router.get("/balance/:accountId",authMiddleware.authMiddleware,accountController.getAccountBalanceController)
module.exports=router