pipeline {
    agent any
    environment {
        PROJECT_ID = 'your-gcp-project-id'
        CLUSTER_NAME = 'your-gke-cluster-name'
        LOCATION = 'your-gke-region-or-zone' // e.g., us-central1
        REGISTRY_NAME = 'your-artifact-registry-repo-name'
        IMAGE_NAME = 'simple-app'
        CREDENTIALS_ID = 'gcp-jenkins-key'
    }
    stages {
        stage('Checkout') {
            steps {
                git branch: 'main', url: 'https://github.com'
            }
        }
        
        stage('Authentication & Docker Build') {
            steps {
                withCredentials([file(credentialsId: "${CREDENTIALS_ID}", variable: 'GCP_KEY')]) {
                    sh 'gcloud auth activate-service-account --key-file=$GCP_KEY'
                    sh "gcloud auth configure-docker ${LOCATION}-docker.pkg.dev --quiet"
                    sh "docker build -t ${LOCATION}-docker.pkg.dev/${PROJECT_ID}/${REGISTRY_NAME}/${IMAGE_NAME}:${BUILD_NUMBER} ."
                }
            }
        }

        stage('Push Image to Registry') {
            steps {
                sh "docker push ${LOCATION}-docker.pkg.dev/${PROJECT_ID}/${REGISTRY_NAME}/${IMAGE_NAME}:${BUILD_NUMBER}"
            }
        }

        stage('Deploy to GKE') {
            steps {
                withCredentials([file(credentialsId: "${CREDENTIALS_ID}", variable: 'GCP_KEY')]) {
                    // Update the deployment file with the exact build number tag
                    sh "sed -i 's/BUILD_NUMBER/${BUILD_NUMBER}/g' k8s.yaml"
                    
                    // Connect to GKE cluster and apply manifests
                    sh "gcloud container clusters get-credentials ${CLUSTER_NAME} --zone ${LOCATION} --project ${PROJECT_ID}"
                    sh "kubectl apply -f k8s.yaml"
                }
            }
        }
    }
}
