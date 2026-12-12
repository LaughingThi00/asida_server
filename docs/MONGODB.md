# MongoDB

Use TLS, a least-privilege application user, firewall allowlists and replica sets for workflows that need transactions. Pooling and five-second selection/connect timeouts are configured. Production disables automatic indexing; apply reviewed indexes during deployment. API lists must use bounded cursor pagination, projections and lean reads.

The application uses Mongoose 9 with the MongoDB 7.x driver. Before upgrading a deployment, confirm the compatibility of its MongoDB server and test transactional auth, credits, and payment flows against a staging replica set. [MongoDB driver compatibility](https://www.mongodb.com/docs/drivers/node/current/reference/compatibility/)
