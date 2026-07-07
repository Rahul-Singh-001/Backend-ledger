const transactionModel=require("../models/transaction.model")
const ledgerModel=require("../models/ledger.model")
const accountModel=require("../models/account.model")
const emailService=require("../services/email.service")
const mongoose=require("mongoose")

/**
 * *  -Create a new transaction
 * The 10-step transfer flow:
     * 1.Validate request
     * 2.validate idempotency key
     * 3.check account status
     * 4.derive sender balance from ledger
     * 5.create transaction (PENDING)
     * 6.create debit ledger entry
     * 7.create credit ledger entry
     * 8.mark transaction completed
     * 9.commit mongodb session
     * 10.send email notification
     *   
 */

async function createTransaction(req,res){
    /**
     * 1.Validate request 
     */
    
    let session
try{
    const {fromAccount,toAccount,amount,idempotencyKey}=req.body
    if(!fromAccount || !toAccount || !amount || !idempotencyKey){
        return res.status(400).json({
            message:"fromAccount,toAccount,amount and idempotencyKey are required"
        })
    }
    const fromUserAccount=await accountModel.findOne({
        _id:fromAccount
    })
    const toUserAccount=await accountModel.findOne({
        _id:toAccount
    })
    if(!fromUserAccount || !toUserAccount){
        return res.status(400).json({
            message:"Invalid fromAccount or toAccount"
        })
    }
    if (fromAccount === toAccount) {
    return res.status(400).json({
        message: "Cannot transfer to the same account."
    });
}

    /**
     * 2.validate idempotency key
     */
    const isTransactionAlreadyExists=await transactionModel.findOne({
        idempotencyKey:idempotencyKey
    })
    if(isTransactionAlreadyExists){
        if(isTransactionAlreadyExists.status==="COMPLETED"){
            return res.status(200).json({
                message:"Transaction already processed",
                transaction:isTransactionAlreadyExists
            })
        }
        if(isTransactionAlreadyExists.status==="PENDING"){
            return res.status(200).json({
                message:"Transaction is still processing"
            })
        }
        if(isTransactionAlreadyExists.status==="FAILED"){
            return res.status(500).json({
                message:"Transaction processing failed,please try again"
            })
        }
        if(isTransactionAlreadyExists.status==="REVERSED"){
            return res.status(500).json({
                message:"Transaction was reversed,please retry"
            })
        }
    }
    /**
     * 3.check account status
     */
    if(fromUserAccount.status!=="ACTIVE" || toUserAccount.status!=="ACTIVE"){
        return res.status(400).json({
            message:"Both fromAccount and toAccount must be ACTIVE to process transaction"
        })
    }

    /**
     * 4.derive sender balance from ledger
     */
    const balance =await fromUserAccount.getBalance();

    if(balance<amount){
        return res.status(400).json({
            message:`Insufficient balance.current balance is ${balance}.Requested balance is ${amount}`
        })
    }
let transaction;
    try {


        /**
         * 5. Create transaction (PENDING)
         */
        const session = await mongoose.startSession()
        session.startTransaction()

        transaction = (await transactionModel.create([ {
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING"
        } ], { session }))[ 0 ]

        const debitLedgerEntry = await ledgerModel.create([ {
            account: fromAccount,
            amount: amount,
            transaction: transaction._id,
            type: "DEBIT"
        } ], { session })

        await (() => {
            return new Promise((resolve) => setTimeout(resolve, 15 * 1000));
        })()

        const creditLedgerEntry = await ledgerModel.create([ {
            account: toAccount,
            amount: amount,
            transaction: transaction._id,
            type: "CREDIT"
        } ], { session })

        await transactionModel.findOneAndUpdate(
            { _id: transaction._id },
            { status: "COMPLETED" },
            { session }
        )


        await session.commitTransaction()
        
    } catch (error) {

        return res.status(400).json({
            message: "Transaction is Pending due to some issue, please retry after sometime",
        })

    }
    /**
      *   10.send email notification
     */
    await emailService.sendTransactionEmail(
    req.user.email,
    req.user.name,
    amount,
    toAccount
);
    
    return res.status(201).json({
        message:"Transaction completed successfully",
        transaction:transaction
    }) 
}catch(err){

        if (session) {
          await session.abortTransaction();
        }

        return res.status(500).json({
            message:err.message
        });

    }finally{
        if(session) await session.endSession();
    
    }

    
}

async function createInitialFundsTransaction(req,res){
    const {toAccount,amount,idempotencyKey}=req.body
    if(!toAccount || !amount || !idempotencyKey){
        return res.status(400).json({
            message:"toAccount,amount and idempotencyKey are required"
        })
    }
        const toUserAccount=await accountModel.findOne({
            _id:toAccount
        })
        if(!toUserAccount){
            return res.status(400).json({
                message:"Invalid toAccount"
            })
        }
        const fromUserAccount=await accountModel.findOne({
            user:req.user._id
        })
        if(!fromUserAccount){
            return res.status(400).json({
                message:"System user account not found"
            })
        }
        const session =await mongoose.startSession()
        session.startTransaction()
        
        const transaction=new transactionModel({
        fromAccount:fromUserAccount._id,
        toAccount,
        amount,
        idempotencyKey,
        status:"PENDING"
        })


        const creditLedgerEntry=await ledgerModel.create([{
            account: toAccount,
            amount:amount,
            transaction:transaction._id,
            type:"CREDIT",
        }],{session})

        const debitLedgerEntry=await ledgerModel.create([{
            account: fromUserAccount._id,
            amount:amount,
            transaction:transaction._id,
            type:"DEBIT",
        }],{session})

        transaction.status='COMPLETED'
        await transaction.save({ session })

        await session.commitTransaction()
        await session.endSession()
        
        return res.status(201).json({
           message: "Initial funds added successfully",
           transaction
        });

    
}
module.exports={createTransaction,createInitialFundsTransaction}