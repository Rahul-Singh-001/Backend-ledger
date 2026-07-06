const express=require("express")
const transactionController=require("../controllers/transaction.controller")
const authMiddleware=require("../middleware/auth.middleware")
const router=express.Router()


/**
 *  -POST/api/transations
 *  - Create a new transaction
 */
router.post("/",authMiddleware.authMiddleware,transactionController.createTransaction)

/**
 *  - POST/api/transactions/system/initial-funds
 *  - Createinitial funds transaction from system user
 */
router.post("/system/initial-funds",authMiddleware.authSystemUserMiddleware,transactionController.createInitialFundsTransaction)


module.exports=router