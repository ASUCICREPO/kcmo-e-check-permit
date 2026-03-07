---
inclusion: auto
---

# Check Implemented Features Before Creating Specs

**CRITICAL**: Before creating any new spec or implementing a feature, you MUST check if it already exists in the codebase.

## Required Steps

1. **Read `docs/IMPLEMENTED_FEATURES.md`** - This document tracks all fully implemented features
2. **Search the codebase** - Use `grepSearch` or `readCode` to verify the feature doesn't exist
3. **Check `backend/lib/backend-stack.ts`** - Most infrastructure is defined here
4. **Ask the user** - If unsure, confirm with the user before proceeding

## When Creating Specs

If the user requests a feature that already exists:

1. ✅ **Inform the user** - "This feature is already implemented in [location]"
2. ✅ **Show the implementation** - Reference the code location and components
3. ✅ **Offer alternatives**:
   - Close the spec (feature complete)
   - Create an enhancement spec (add improvements)
   - Document the existing implementation
4. ❌ **DO NOT** - Create duplicate specs or re-implement existing features

## When Implementing Features

After implementing a new feature:

1. ✅ **Update `docs/IMPLEMENTED_FEATURES.md`** - Add the new feature with full documentation
2. ✅ **Include in commit** - Commit the updated documentation with your implementation
3. ✅ **Use the template** - Follow the existing format in IMPLEMENTED_FEATURES.md

## Example Check Process

```
User: "I want to build an email ingestion pipeline with SES"

Kiro Actions:
1. Read docs/IMPLEMENTED_FEATURES.md
2. Find "Email Ingestion Pipeline" section (Status: ✅ Fully Implemented)
3. Read backend/lib/backend-stack.ts lines 176-195
4. Inform user: "This feature already exists. SES → S3 → SQS is fully implemented."
5. Offer to close spec or create enhancement
```

## Benefits

- ✅ Prevents duplicate work
- ✅ Maintains single source of truth
- ✅ Helps teammates understand what exists
- ✅ Reduces confusion and wasted effort
- ✅ Keeps documentation up-to-date

## Document Location

**File**: `docs/IMPLEMENTED_FEATURES.md`  
**Format**: Markdown with sections per feature  
**Update Frequency**: Every time a feature is implemented  
**Owner**: All team members
